import {
  HardwareComponent,
  ComponentConnection,
  ElectricalAdvisory,
} from '../types/cms.ts';
import { parseVoltageRange } from './urlSafety.ts';

function isGroundPin(pin: string): boolean {
  return /^(gnd|ground|vss|agnd|dgnd|com|-)$/i.test(pin.trim());
}

function isPowerPin(pin: string): boolean {
  return /^(vcc|vdd|vin|3v3|3\.3v|5v|12v|24v|vbus|vbat|bat|\+)$/i.test(pin.trim());
}

/**
 * Computes conservative electrical engineering advisories from actual saved components & connections.
 * Never certifies a circuit as electrically safe — surfaces potential mismatches, pin conflicts,
 * and missing common grounds for human verification.
 */
export function analyzeCircuitConnections(
  components: HardwareComponent[],
  connections: ComponentConnection[]
): ElectricalAdvisory[] {
  const advisories: ElectricalAdvisory[] = [];
  if (components.length === 0 || connections.length === 0) return advisories;

  const compMap = new Map(components.map((c) => [c.id, c]));

  // 1. Check voltage incompatibility on each connection & against component operating voltage
  for (const conn of connections) {
    if (conn.signalType === 'Ground') continue;

    const src = compMap.get(conn.sourceComponentId);
    const dst = compMap.get(conn.destinationComponentId);
    if (!src || !dst) {
      advisories.push({
        id: `orphan-${conn.id}`,
        severity: 'warning',
        title: 'Unresolved component reference',
        message: `Connection "${conn.purpose || conn.id}" references a component that is no longer in the component list.`,
        connectionIds: [conn.id],
      });
      continue;
    }

    const connVolt = parseVoltageRange(conn.voltageLevel);
    const srcVolt = parseVoltageRange(src.voltage);
    const dstVolt = parseVoltageRange(dst.voltage);

    if (connVolt && dstVolt && connVolt.max > dstVolt.max + 0.3) {
      advisories.push({
        id: `volt-dst-${conn.id}`,
        severity: 'warning',
        title: 'Possible overvoltage at destination',
        message: `${src.name} (${conn.sourcePin}) sends ${conn.voltageLevel} to ${dst.name} (${conn.destinationPin}), whose rated voltage is ${dst.voltage}. Verify logic-level shifting or regulation.`,
        connectionIds: [conn.id],
        componentIds: [src.id, dst.id],
      });
    } else if (conn.signalType !== 'Power' && srcVolt && dstVolt) {
      const diff = Math.abs(srcVolt.max - dstVolt.max);
      if (diff >= 1.2 && !isPowerPin(conn.sourcePin) && !isPowerPin(conn.destinationPin)) {
        advisories.push({
          id: `logic-diff-${conn.id}`,
          severity: 'caution',
          title: 'Mixed voltage domain signal',
          message: `Signal "${conn.purpose || conn.signalType}" links ${src.name} (${src.voltage}) and ${dst.name} (${dst.voltage}). Confirm voltage-level tolerance or add a level shifter.`,
          connectionIds: [conn.id],
          componentIds: [src.id, dst.id],
        });
      }
    }

    if (conn.signalType === 'Power' && (isGroundPin(conn.sourcePin) || isGroundPin(conn.destinationPin))) {
      advisories.push({
        id: `pwr-gnd-${conn.id}`,
        severity: 'warning',
        title: 'Power signal tied to a ground pin',
        message: `Connection "${conn.purpose}" marks a Power signal involving ${conn.sourcePin} → ${conn.destinationPin}. Confirm this is not a short circuit.`,
        connectionIds: [conn.id],
        componentIds: [src.id, dst.id],
      });
    }
  }

  // 2. Check pin conflicts (same component pin assigned to multiple non-shared signal types)
  const pinUsage = new Map<string, ComponentConnection[]>();
  const recordPin = (compId: string, pin: string, conn: ComponentConnection) => {
    const cleanPin = pin.trim().toUpperCase();
    if (!cleanPin) return;
    const key = `${compId}::${cleanPin}`;
    const existing = pinUsage.get(key) || [];
    existing.push(conn);
    pinUsage.set(key, existing);
  };

  for (const conn of connections) {
    recordPin(conn.sourceComponentId, conn.sourcePin, conn);
    recordPin(conn.destinationComponentId, conn.destinationPin, conn);
  }

  for (const [key, list] of pinUsage.entries()) {
    if (list.length <= 1) continue;
    const [compId, pin] = key.split('::');
    const comp = compMap.get(compId);
    if (!comp) continue;

    // Power, Ground, and shared bus protocols (I2C, SPI SCK/MOSI/MISO) can legitimately fan out
    if (isGroundPin(pin) || isPowerPin(pin)) continue;
    const allI2C = list.every((c) => c.signalType === 'I2C');
    const allGround = list.every((c) => c.signalType === 'Ground');
    const allPower = list.every((c) => c.signalType === 'Power');
    if (allI2C || allGround || allPower) continue;

    advisories.push({
      id: `pin-conflict-${compId}-${pin}`,
      severity: 'caution',
      title: `Shared pin assignment on ${comp.name} (${pin})`,
      message: `Pin ${pin} on ${comp.name} appears in ${list.length} connections (${list
        .map((c) => c.signalType)
        .join(', ')}). Confirm multiplexing, bus sharing, or alternate pin routing.`,
      connectionIds: list.map((c) => c.id),
      componentIds: [compId],
    });
  }

  // 3. Check for missing common ground across connected components
  const connectedComponentIds = new Set<string>();
  const groundConnectedIds = new Set<string>();
  for (const conn of connections) {
    connectedComponentIds.add(conn.sourceComponentId);
    connectedComponentIds.add(conn.destinationComponentId);
    if (conn.signalType === 'Ground' || isGroundPin(conn.sourcePin) || isGroundPin(conn.destinationPin)) {
      groundConnectedIds.add(conn.sourceComponentId);
      groundConnectedIds.add(conn.destinationComponentId);
    }
  }

  const hasNonPowerConnections = connections.some((c) => c.signalType !== 'Ground');
  if (connectedComponentIds.size >= 2 && hasNonPowerConnections) {
    const missingGround = Array.from(connectedComponentIds).filter((id) => !groundConnectedIds.has(id));
    if (groundConnectedIds.size === 0) {
      advisories.push({
        id: 'missing-common-ground-all',
        severity: 'caution',
        title: 'No ground reference defined',
        message: 'None of the configured connections are marked as Ground (GND). Ensure all power domains share a documented common ground reference.',
      });
    } else if (missingGround.length > 0) {
      const names = missingGround
        .map((id) => compMap.get(id)?.name)
        .filter(Boolean)
        .join(', ');
      advisories.push({
        id: 'missing-common-ground-partial',
        severity: 'caution',
        title: 'Components without a documented ground link',
        message: `These connected components have no Ground (GND) connection recorded yet: ${names}. Verify common ground continuity before powering hardware.`,
        componentIds: missingGround,
      });
    }
  }

  // Always include a subtle info note reminding visitors that diagram checks are advisory
  if (advisories.length === 0) {
    advisories.push({
      id: 'advisory-reminder',
      severity: 'info',
      title: 'No automated conflicts detected',
      message: 'Always verify datasheets, pin current limits, and decoupling capacitors independently before powering physical hardware.',
    });
  }

  return advisories;
}
