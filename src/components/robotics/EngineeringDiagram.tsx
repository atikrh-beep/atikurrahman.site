import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eye,
  EyeOff,
  Activity,
  Play,
  AlertTriangle,
  Info,
  X,
  ExternalLink,
  Cpu,
  Zap,
} from 'lucide-react';
import {
  HardwareComponent,
  ComponentConnection,
  DiagramSettings,
  DiagramNodePosition,
  SIGNAL_COLORS,
} from '../../types/cms.ts';
import { analyzeCircuitConnections } from '../../utils/electricalAnalyzer.ts';
import { sanitizeUrl } from '../../utils/urlSafety.ts';

interface EngineeringDiagramProps {
  components: HardwareComponent[];
  connections: ComponentConnection[];
  settings: DiagramSettings;
  onSettingsChange?: (next: DiagramSettings) => void;
  editable?: boolean;
}

const NODE_W = 190;
const NODE_H = 88;
const CANVAS_PAD = 60;

function computeAutoLayout(components: HardwareComponent[]): Record<string, DiagramNodePosition> {
  const positions: Record<string, DiagramNodePosition> = {};
  const roleOrder: Record<string, number> = {
    power: 0,
    controller: 1,
    driver: 2,
    module: 2,
    sensor: 3,
    actuator: 3,
    display: 3,
  };

  const columns: Record<number, HardwareComponent[]> = { 0: [], 1: [], 2: [], 3: [] };
  components.forEach((comp) => {
    const col = roleOrder[comp.role || 'module'] ?? 2;
    columns[col].push(comp);
  });

  const nonEmptyCols = Object.keys(columns)
    .map(Number)
    .filter((k) => columns[k].length > 0)
    .sort((a, b) => a - b);

  const colGap = 270;
  const rowGap = 135;

  const maxRows = Math.max(1, ...nonEmptyCols.map((k) => columns[k].length));

  nonEmptyCols.forEach((colKey, colIdx) => {
    const items = columns[colKey];
    const colHeight = items.length * rowGap;
    const totalHeight = maxRows * rowGap;
    const yOffset = (totalHeight - colHeight) / 2;

    items.forEach((comp, rowIdx) => {
      positions[comp.id] = {
        x: CANVAS_PAD + colIdx * colGap,
        y: CANVAS_PAD + yOffset + rowIdx * rowGap,
      };
    });
  });

  return positions;
}

function getPinAnchor(
  pos: DiagramNodePosition,
  pinIndex: number,
  totalPins: number,
  side: 'left' | 'right'
): { x: number; y: number } {
  const usable = NODE_H - 28;
  const step = totalPins <= 1 ? usable / 2 : usable / (totalPins - 1);
  const y = pos.y + 18 + (totalPins <= 1 ? usable / 2 : pinIndex * step);
  return {
    x: side === 'left' ? pos.x : pos.x + NODE_W,
    y,
  };
}

export const EngineeringDiagram: React.FC<EngineeringDiagramProps> = ({
  components,
  connections,
  settings,
  onSettingsChange,
  editable = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [animCycle, setAnimCycle] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0, nodeX: 0, nodeY: 0 });

  const [showConnections, setShowConnections] = useState(settings.showAllConnections !== false);
  const [animateSignals, setAnimateSignals] = useState(settings.animateSignals !== false);
  const [showPinLabels, setShowPinLabels] = useState(settings.showPinLabels !== false);
  const [highlightedComponentId, setHighlightedComponentId] = useState<string>('all');

  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);

  // Sync external settings changes into local controls
  useEffect(() => {
    setShowConnections(settings.showAllConnections !== false);
    setAnimateSignals(settings.animateSignals !== false);
    setShowPinLabels(settings.showPinLabels !== false);
  }, [settings.showAllConnections, settings.animateSignals, settings.showPinLabels]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mql.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // Scroll-triggered progressive reveal
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (prefersReducedMotion || !settings.progressiveDraw) {
      setHasEnteredView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHasEnteredView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReducedMotion, settings.progressiveDraw]);

  const autoPositions = useMemo(() => computeAutoLayout(components), [components]);

  const positions = useMemo(() => {
    const merged: Record<string, DiagramNodePosition> = {};
    components.forEach((c) => {
      merged[c.id] = settings.nodePositions?.[c.id] || autoPositions[c.id] || { x: CANVAS_PAD, y: CANVAS_PAD };
    });
    return merged;
  }, [components, settings.nodePositions, autoPositions]);

  const canvasBounds = useMemo(() => {
    const xs = Object.values(positions).map((p) => p.x + NODE_W);
    const ys = Object.values(positions).map((p) => p.y + NODE_H);
    return {
      width: Math.max(760, ...xs, 0) + CANVAS_PAD,
      height: Math.max(360, ...ys, 0) + CANVAS_PAD,
    };
  }, [positions]);

  const advisories = useMemo(
    () => analyzeCircuitConnections(components, connections),
    [components, connections]
  );

  const warningCount = advisories.filter((a) => a.severity === 'warning' || a.severity === 'caution').length;

  const compMap = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

  // Precompute deterministic routed SVG paths strictly from saved connections
  const wireGeometry = useMemo(() => {
    const valid = connections.filter(
      (c) => compMap.has(c.sourceComponentId) && compMap.has(c.destinationComponentId)
    );
    const pairTotals = new Map<string, number>();
    valid.forEach((conn) => {
      const pairKey = [conn.sourceComponentId, conn.destinationComponentId].sort().join('::');
      pairTotals.set(pairKey, (pairTotals.get(pairKey) || 0) + 1);
    });
    const pairCounters = new Map<string, number>();

    return valid.map((conn, idx) => {
        const srcPos = positions[conn.sourceComponentId];
        const dstPos = positions[conn.destinationComponentId];
        const srcGoesRight = srcPos.x <= dstPos.x;

        const pairKey = [conn.sourceComponentId, conn.destinationComponentId].sort().join('::');
        const lane = pairCounters.get(pairKey) || 0;
        const totalForPair = Math.max(1, pairTotals.get(pairKey) || 1);
        pairCounters.set(pairKey, lane + 1);

        const srcAnchor = getPinAnchor(
          srcPos,
          lane,
          totalForPair,
          srcGoesRight ? 'right' : 'left'
        );
        const dstAnchor = getPinAnchor(
          dstPos,
          lane,
          totalForPair,
          srcGoesRight ? 'left' : 'right'
        );

        const dx = Math.abs(dstAnchor.x - srcAnchor.x);
        const ctrlOffset = Math.max(48, Math.min(130, dx * 0.45)) + (lane % 3) * 10;
        const c1x = srcGoesRight ? srcAnchor.x + ctrlOffset : srcAnchor.x - ctrlOffset;
        const c2x = srcGoesRight ? dstAnchor.x - ctrlOffset : dstAnchor.x + ctrlOffset;

        const pathD = `M ${srcAnchor.x} ${srcAnchor.y} C ${c1x} ${srcAnchor.y}, ${c2x} ${dstAnchor.y}, ${dstAnchor.x} ${dstAnchor.y}`;
        const midX = (srcAnchor.x + dstAnchor.x) / 2;
        const midY = (srcAnchor.y + dstAnchor.y) / 2 - 6;
        const color = conn.wireColor || SIGNAL_COLORS[conn.signalType] || '#60A5FA';

        return {
          conn,
          idx,
          pathD,
          srcAnchor,
          dstAnchor,
          midX,
          midY,
          color,
        };
      });
  }, [connections, positions, compMap]);

  const selectedConnection = selectedConnectionId
    ? connections.find((c) => c.id === selectedConnectionId) || null
    : null;
  const selectedComponent = selectedComponentId
    ? compMap.get(selectedComponentId) || null
    : null;

  const isConnHighlighted = (conn: ComponentConnection) => {
    if (selectedConnectionId) return conn.id === selectedConnectionId;
    if (selectedComponentId) {
      return conn.sourceComponentId === selectedComponentId || conn.destinationComponentId === selectedComponentId;
    }
    if (highlightedComponentId !== 'all') {
      return conn.sourceComponentId === highlightedComponentId || conn.destinationComponentId === highlightedComponentId;
    }
    return true;
  };

  const isCompHighlighted = (compId: string) => {
    if (selectedComponentId) return compId === selectedComponentId;
    if (selectedConnection) {
      return selectedConnection.sourceComponentId === compId || selectedConnection.destinationComponentId === compId;
    }
    if (highlightedComponentId !== 'all') return compId === highlightedComponentId;
    return true;
  };

  const updateSettings = (patch: Partial<DiagramSettings>) => {
    if (onSettingsChange) {
      onSettingsChange({ ...settings, ...patch });
    }
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).getAttribute('data-role') === 'canvas-bg') {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingNodeId && editable) {
      const dx = (e.clientX - dragStartRef.current.x) / zoom;
      const dy = (e.clientY - dragStartRef.current.y) / zoom;
      const nextX = Math.max(16, Math.round(dragStartRef.current.nodeX + dx));
      const nextY = Math.max(16, Math.round(dragStartRef.current.nodeY + dy));
      updateSettings({
        nodePositions: {
          ...(settings.nodePositions || {}),
          [draggingNodeId]: { x: nextX, y: nextY },
        },
      });
      return;
    }
    if (isPanning) {
      setPan({
        x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
      });
    }
  };

  const handleSvgPointerUp = () => {
    setIsPanning(false);
    setDraggingNodeId(null);
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setHighlightedComponentId('all');
    setSelectedConnectionId(null);
    setSelectedComponentId(null);
  };

  if (components.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-hover)] bg-[var(--accent-tint)] p-8 text-center space-y-1.5">
        <Cpu className="w-5 h-5 text-[var(--text-muted)] mx-auto" />
        <p className="text-sm font-medium text-[var(--text-primary)] m-0">
          No hardware components configured yet
        </p>
        <p className="text-xs text-[var(--text-muted)] m-0">
          Add real components and connections to render the interactive engineering diagram.
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-3">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            title="Zoom in"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            title="Zoom out"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums px-1">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Highlight component"
            value={highlightedComponentId}
            onChange={(e) => {
              setHighlightedComponentId(e.target.value);
              setSelectedConnectionId(null);
            }}
            className="px-2 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[11px] font-mono text-[var(--text-primary)] focus:outline-none max-w-[165px]"
          >
            <option value="all">All components</option>
            {components.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              const next = !showConnections;
              setShowConnections(next);
              if (editable) updateSettings({ showAllConnections: next });
            }}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
          >
            {showConnections ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {showConnections ? 'Hide Lines' : 'Show Lines'}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !animateSignals;
              setAnimateSignals(next);
              if (editable) updateSettings({ animateSignals: next });
            }}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-mono cursor-pointer whitespace-nowrap ${
              animateSignals
                ? 'border-[var(--text-primary)]/40 bg-[var(--accent-tint)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            <Activity className="w-3 h-3" />
            Signals
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !showPinLabels;
              setShowPinLabels(next);
              if (editable) updateSettings({ showPinLabels: next });
            }}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-mono cursor-pointer whitespace-nowrap ${
              showPinLabels
                ? 'border-[var(--text-primary)]/40 bg-[var(--accent-tint)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            Pins
          </button>

          {!prefersReducedMotion && (
            <button
              type="button"
              onClick={() => {
                setHasEnteredView(false);
                requestAnimationFrame(() => {
                  setAnimCycle((n) => n + 1);
                  setHasEnteredView(true);
                });
              }}
              aria-label="Replay connection animation"
              title="Replay animation"
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Play className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Main SVG Viewport */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden relative">
        <div className="overflow-x-auto touch-pan-x touch-pan-y">
          <svg
            key={animCycle}
            viewBox={`0 0 ${canvasBounds.width} ${canvasBounds.height}`}
            className={`w-full min-w-[680px] h-[360px] sm:h-[440px] md:h-[500px] select-none ${
              isPanning ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
            role="img"
            aria-label="Interactive hardware architecture diagram"
          >
            <defs>
              <pattern id="eng-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="0.8" fill="currentColor" opacity="0.14" />
              </pattern>
            </defs>

            <rect
              data-role="canvas-bg"
              width={canvasBounds.width}
              height={canvasBounds.height}
              fill="url(#eng-grid)"
              className="text-[var(--text-muted)]"
              onClick={() => {
                setSelectedConnectionId(null);
                setSelectedComponentId(null);
              }}
            />

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* SVG Connection Wires */}
              {showConnections &&
                wireGeometry.map(({ conn, idx, pathD, srcAnchor, dstAnchor, midX, midY, color }) => {
                  const highlighted = isConnHighlighted(conn);
                  const isSelected = selectedConnectionId === conn.id;
                  const shouldDraw = hasEnteredView && settings.progressiveDraw && !prefersReducedMotion;
                  const shouldPulse =
                    hasEnteredView && animateSignals && !prefersReducedMotion && highlighted;

                  return (
                    <g
                      key={conn.id}
                      style={{
                        opacity: hasEnteredView ? (highlighted ? 1 : 0.16) : 0,
                        transition: 'opacity 300ms ease',
                      }}
                    >
                      {/* Wide invisible click hitbox */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedConnectionId(conn.id);
                          setSelectedComponentId(null);
                        }}
                      />

                      {/* Visible wire */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={color}
                        strokeWidth={isSelected ? 3.2 : 2}
                        strokeLinecap="round"
                        pathLength={1}
                        className={shouldDraw ? 'diagram-wire-draw cursor-pointer' : 'cursor-pointer'}
                        style={shouldDraw ? { animationDelay: `${200 + idx * 90}ms` } : undefined}
                        strokeDasharray={conn.status === 'planned' ? '5 4' : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedConnectionId(conn.id);
                          setSelectedComponentId(null);
                        }}
                      />

                      {/* Illuminated connection points */}
                      <circle cx={srcAnchor.x} cy={srcAnchor.y} r={isSelected ? 4.5 : 3.5} fill={color} />
                      <circle cx={dstAnchor.x} cy={dstAnchor.y} r={isSelected ? 4.5 : 3.5} fill={color} />

                      {/* Animated signal pulse traveling along wire */}
                      {shouldPulse && (
                        <circle r="3.5" fill={color} opacity="0.95">
                          <animateMotion
                            dur={`${2.6 + (idx % 3) * 0.5}s`}
                            repeatCount="indefinite"
                            path={pathD}
                          />
                        </circle>
                      )}

                      {/* Pin / signal label on midpoint */}
                      {showPinLabels && (highlighted || isSelected) && (
                        <g
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedConnectionId(conn.id);
                            setSelectedComponentId(null);
                          }}
                        >
                          <text
                            x={midX}
                            y={midY}
                            textAnchor="middle"
                            fontSize="9"
                            fontFamily="ui-monospace, SFMono-Regular, monospace"
                            fill="var(--text-primary)"
                            stroke="var(--bg-surface)"
                            strokeWidth="3"
                            paintOrder="stroke"
                          >
                            {conn.sourcePin} → {conn.destinationPin} ({conn.signalType})
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

              {/* Hardware Component Nodes */}
              {components.map((comp, idx) => {
                const pos = positions[comp.id] || { x: CANVAS_PAD, y: CANVAS_PAD };
                const highlighted = isCompHighlighted(comp.id);
                const isSelected = selectedComponentId === comp.id;

                return (
                  <g
                    key={comp.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    style={{
                      opacity: hasEnteredView ? (highlighted ? 1 : 0.3) : 0,
                      transition: `opacity 500ms cubic-bezier(0.22, 1, 0.36, 1) ${
                        prefersReducedMotion ? 0 : idx * 70
                      }ms`,
                    }}
                    className={editable ? 'cursor-move' : 'cursor-pointer'}
                    onPointerDown={(e) => {
                      if (!editable) return;
                      e.stopPropagation();
                      setDraggingNodeId(comp.id);
                      dragStartRef.current = {
                        x: e.clientX,
                        y: e.clientY,
                        nodeX: pos.x,
                        nodeY: pos.y,
                      };
                      (e.currentTarget as Element).setPointerCapture(e.pointerId);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedComponentId(comp.id);
                      setSelectedConnectionId(null);
                    }}
                  >
                    <rect
                      width={NODE_W}
                      height={NODE_H}
                      rx={12}
                      fill="var(--bg-page)"
                      stroke={isSelected ? 'var(--text-primary)' : 'var(--border-hover)'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <text
                      x={12}
                      y={22}
                      fontSize="9"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      fill="var(--text-muted)"
                    >
                      {(comp.role || comp.category || 'component').toUpperCase().slice(0, 18)}
                    </text>
                    <text
                      x={12}
                      y={42}
                      fontSize="12"
                      fontWeight="600"
                      fill="var(--text-primary)"
                    >
                      {comp.name.length > 21 ? `${comp.name.slice(0, 20)}…` : comp.name}
                    </text>
                    <text
                      x={12}
                      y={59}
                      fontSize="9.5"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      fill="var(--text-muted)"
                    >
                      {[comp.voltage, comp.protocol].filter(Boolean).join(' · ').slice(0, 26) || 'Component node'}
                    </text>
                    {showPinLabels && comp.pins.length > 0 && (
                      <text
                        x={12}
                        y={75}
                        fontSize="8.5"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                        fill="var(--text-muted)"
                        opacity="0.85"
                      >
                        Pins: {comp.pins.slice(0, 4).join(', ')}
                        {comp.pins.length > 4 ? ` +${comp.pins.length - 4}` : ''}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Selected Connection Info Panel */}
        {selectedConnection && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-2.5 animate-fade-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                  Connection Details · {selectedConnection.signalType}
                </span>
                <h4 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                  {compMap.get(selectedConnection.sourceComponentId)?.name || 'Source'} ({selectedConnection.sourcePin}) →{' '}
                  {compMap.get(selectedConnection.destinationComponentId)?.name || 'Destination'} ({selectedConnection.destinationPin})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedConnectionId(null)}
                aria-label="Close connection panel"
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: selectedConnection.wireColor || SIGNAL_COLORS[selectedConnection.signalType] }}
                />
                {selectedConnection.signalType}
              </span>
              <span>Voltage: {selectedConnection.voltageLevel || 'Unspecified'}</span>
              <span>Status: {selectedConnection.status}</span>
            </div>
            {selectedConnection.purpose && (
              <p className="text-xs sm:text-sm text-[var(--text-primary)] m-0">
                <strong>Purpose:</strong> {selectedConnection.purpose}
              </p>
            )}
            {selectedConnection.explanation && (
              <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed m-0">
                {selectedConnection.explanation}
              </p>
            )}
          </div>
        )}

        {/* Selected Component Info Panel */}
        {selectedComponent && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 space-y-3 animate-fade-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {selectedComponent.photoUrl && (
                  <img
                    src={selectedComponent.photoUrl}
                    alt={selectedComponent.name}
                    className="w-12 h-12 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                    {selectedComponent.category}
                    {selectedComponent.manufacturerModel ? ` · ${selectedComponent.manufacturerModel}` : ''}
                  </span>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)] m-0 truncate">
                    {selectedComponent.name}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComponentId(null)}
                aria-label="Close component panel"
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedComponent.description && (
              <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed m-0">
                {selectedComponent.description}
              </p>
            )}

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-[var(--text-muted)]">
              {selectedComponent.voltage && <span>Voltage: {selectedComponent.voltage}</span>}
              {selectedComponent.current && <span>Current: {selectedComponent.current}</span>}
              {selectedComponent.protocol && <span>Protocol: {selectedComponent.protocol}</span>}
              {selectedComponent.pins.length > 0 && <span>Pins: {selectedComponent.pins.join(', ')}</span>}
            </div>

            {sanitizeUrl(selectedComponent.datasheetUrl) && (
              <a
                href={sanitizeUrl(selectedComponent.datasheetUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-mono text-[var(--text-primary)] underline underline-offset-4"
              >
                Datasheet <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Signal Legend */}
      {connections.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11px] font-mono text-[var(--text-muted)]">
          {Array.from(new Set(connections.map((c) => c.signalType))).map((sig) => (
            <span key={sig} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-0.5 rounded-full inline-block"
                style={{ backgroundColor: SIGNAL_COLORS[sig] }}
              />
              {sig}
            </span>
          ))}
          <span className="ml-auto opacity-80">
            {editable ? 'Drag nodes to adjust layout · Click wire or node to inspect' : 'Click any wire or component to inspect'}
          </span>
        </div>
      )}

      {/* Electrical Compatibility Advisories */}
      {advisories.length > 0 && (
        <div className="space-y-2 pt-1">
          {warningCount > 0 && (
            <p className="text-[11px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5 m-0">
              <Zap className="w-3.5 h-3.5" />
              Electrical Engineering Advisories ({warningCount}) — Verify independently before powering hardware
            </p>
          )}
          <div className="space-y-2">
            {advisories.map((adv) => (
              <div
                key={adv.id}
                className={`px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
                  adv.severity === 'warning'
                    ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                    : adv.severity === 'caution'
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-[var(--border-subtle)] bg-[var(--accent-tint)] text-[var(--text-muted)]'
                }`}
              >
                {adv.severity === 'info' ? (
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                )}
                <div>
                  <strong className="font-medium">{adv.title}:</strong> {adv.message}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
