import React, { useMemo, useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Send,
  Maximize2,
  Smartphone,
  Eye,
  FileText,
  Cpu,
  Type,
  Image as ImageIcon,
  Code2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  RoboticsProjectRecord,
  HardwareComponent,
  ComponentConnection,
  RoboticsDocSection,
  DEFAULT_DOC_SECTION_TEMPLATES,
  SIGNAL_TYPES,
  SIGNAL_COLORS,
  SignalType,
  ConnectionStatus,
  PublishStatus,
  RoboticsDifficulty,
  RoboticsLifecycleStatus,
} from '../../types/cms.ts';
import { ContentBlock, TextBlock, ImageBlock, CodeBlock, TechnicalSpecsBlock } from '../../types/contentBlocks.ts';
import { generateId, slugify, sanitizeUrl } from '../../utils/urlSafety.ts';
import { saveRoboticsProject } from '../../services/cmsService.ts';
import { extractFriendlyFirebaseError } from '../../firebase.ts';
import { MarkdownToolbarEditor } from '../cms/MarkdownToolbarEditor.tsx';
import { CODE_LANGUAGES } from '../cms/CodeBlockView.tsx';
import { AssetUploadField } from '../cms/AssetUploadField.tsx';
import { ToastBanner } from '../cms/ToastBanner.tsx';
import { ConfirmDialog } from '../cms/ConfirmDialog.tsx';
import { EngineeringDiagram } from './EngineeringDiagram.tsx';
import { RoboticsProjectViewer } from './RoboticsProjectViewer.tsx';

const COMPONENT_TEMPLATES: Partial<HardwareComponent>[] = [
  { name: 'ESP32-S3', category: 'Microcontroller', role: 'controller', voltage: '3.3V', protocol: 'WiFi, BLE, I2C, SPI, UART', pins: ['3V3', 'GND', 'GPIO1', 'GPIO2', 'SDA', 'SCL', 'TX', 'RX'] },
  { name: 'Arduino Uno', category: 'Microcontroller', role: 'controller', voltage: '5V', protocol: 'UART, I2C, SPI, PWM', pins: ['5V', '3V3', 'GND', 'D2', 'D3', 'D9', 'A0', 'A4', 'A5'] },
  { name: 'Raspberry Pi', category: 'Single-Board Computer', role: 'controller', voltage: '5V', protocol: 'I2C, SPI, UART, GPIO', pins: ['5V', '3V3', 'GND', 'SDA', 'SCL', 'TX', 'RX', 'GPIO18'] },
  { name: 'ESP8266', category: 'Microcontroller', role: 'controller', voltage: '3.3V', protocol: 'WiFi, I2C, UART', pins: ['3V3', 'GND', 'D1', 'D2', 'D4', 'TX', 'RX'] },
  { name: 'HC-SR04', category: 'Ultrasonic Sensor', role: 'sensor', voltage: '5V', protocol: 'Digital', pins: ['VCC', 'TRIG', 'ECHO', 'GND'] },
  { name: 'SG90 Servo', category: 'Actuator', role: 'actuator', voltage: '5V', protocol: 'PWM', pins: ['VCC', 'GND', 'PWM'] },
  { name: 'PCA9685', category: 'PWM Driver', role: 'driver', voltage: '3.3V–5V', protocol: 'I2C', pins: ['VCC', 'GND', 'SDA', 'SCL', 'V+'] },
  { name: 'L298N Motor Driver', category: 'Motor Driver', role: 'driver', voltage: '5V–12V', protocol: 'PWM / Digital', pins: ['12V', '5V', 'GND', 'ENA', 'IN1', 'IN2', 'OUT1', 'OUT2'] },
  { name: 'OLED Display (SSD1306)', category: 'Display', role: 'display', voltage: '3.3V–5V', protocol: 'I2C', pins: ['VCC', 'GND', 'SCL', 'SDA'] },
  { name: 'LiPo Battery (2S)', category: 'Power Supply', role: 'power', voltage: '7.4V', protocol: 'DC Power', pins: ['+', '-'] },
  { name: 'Buck Converter', category: 'Power Regulation', role: 'power', voltage: '5V', protocol: 'DC Power', pins: ['IN+', 'IN-', 'OUT+', 'OUT-'] },
];

interface RoboticsEditorModalProps {
  initialProject?: RoboticsProjectRecord | null;
  existingSlugs?: string[];
  onClose: () => void;
  onSaved: (slug: string, status: PublishStatus) => void;
}

type TopMode = 'editor' | 'live-preview' | 'mobile-preview';
type EditorSubTab = 'documentation' | 'engineering';

export const RoboticsEditorModal: React.FC<RoboticsEditorModalProps> = ({
  initialProject,
  existingSlugs = [],
  onClose,
  onSaved,
}) => {
  const isExisting = Boolean(initialProject);
  const [projectId] = useState(() => initialProject?.id || generateId('rob'));

  const [title, setTitle] = useState(initialProject?.title || '');
  const [slug, setSlug] = useState(initialProject?.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(initialProject?.slug));
  const [category, setCategory] = useState(initialProject?.category || 'Embedded IoT');
  const [shortDescription, setShortDescription] = useState(initialProject?.shortDescription || '');
  const [fullDescription, setFullDescription] = useState(initialProject?.fullDescription || '');
  const [projectStatus, setProjectStatus] = useState<RoboticsLifecycleStatus>(
    initialProject?.projectStatus || 'In Progress'
  );
  const [difficulty, setDifficulty] = useState<RoboticsDifficulty>(
    initialProject?.difficulty || 'Intermediate'
  );
  const [period, setPeriod] = useState(initialProject?.period || '');
  const [thumbnail, setThumbnail] = useState(initialProject?.thumbnail || '');
  const [thumbnailPath, setThumbnailPath] = useState(initialProject?.thumbnailPath || '');
  const [gallery, setGallery] = useState(initialProject?.gallery || []);
  const [githubUrl, setGithubUrl] = useState(initialProject?.githubUrl || '');
  const [documentationUrl, setDocumentationUrl] = useState(initialProject?.documentationUrl || '');
  const [demoUrl, setDemoUrl] = useState(initialProject?.demoUrl || '');

  const [components, setComponents] = useState<HardwareComponent[]>(initialProject?.components || []);
  const [connections, setConnections] = useState<ComponentConnection[]>(initialProject?.connections || []);
  const [diagramSettings, setDiagramSettings] = useState(
    initialProject?.diagramSettings || {
      animateSignals: true,
      progressiveDraw: true,
      showPinLabels: true,
      showAllConnections: true,
      nodePositions: {},
    }
  );
  const [docSections, setDocSections] = useState<RoboticsDocSection[]>(() =>
    initialProject?.docSections && initialProject.docSections.length > 0
      ? initialProject.docSections
      : DEFAULT_DOC_SECTION_TEMPLATES.map((t) => ({
          id: generateId('sec'),
          key: t.key,
          title: t.title,
          blocks: [],
        }))
  );

  const [topMode, setTopMode] = useState<TopMode>('editor');
  const [subTab, setSubTab] = useState<EditorSubTab>('documentation');
  const [fullscreenPreview, setFullscreenPreview] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const draftRecord: RoboticsProjectRecord = useMemo(
    () => ({
      id: projectId,
      slug: slugify(slug || title || 'preview-project'),
      title: title || 'Untitled Project',
      category,
      shortDescription,
      fullDescription,
      projectStatus,
      difficulty,
      period,
      thumbnail: thumbnail || undefined,
      thumbnailPath: thumbnailPath || undefined,
      gallery,
      githubUrl,
      documentationUrl,
      demoUrl,
      components,
      connections,
      diagramSettings,
      docSections,
      status: initialProject?.status || 'draft',
      createdAt: initialProject?.createdAt || Date.now(),
      updatedAt: Date.now(),
      publishedAt: initialProject?.publishedAt || null,
      createdBy: initialProject?.createdBy || '',
    }),
    [
      projectId,
      slug,
      title,
      category,
      shortDescription,
      fullDescription,
      projectStatus,
      difficulty,
      period,
      thumbnail,
      thumbnailPath,
      gallery,
      githubUrl,
      documentationUrl,
      demoUrl,
      components,
      connections,
      diagramSettings,
      docSections,
      initialProject,
    ]
  );

  const currentHash = useMemo(
    () =>
      JSON.stringify({
        title,
        slug,
        category,
        shortDescription,
        fullDescription,
        projectStatus,
        difficulty,
        period,
        thumbnail,
        gallery,
        githubUrl,
        documentationUrl,
        demoUrl,
        components,
        connections,
        diagramSettings,
        docSections,
      }),
    [
      title,
      slug,
      category,
      shortDescription,
      fullDescription,
      projectStatus,
      difficulty,
      period,
      thumbnail,
      gallery,
      githubUrl,
      documentationUrl,
      demoUrl,
      components,
      connections,
      diagramSettings,
      docSections,
    ]
  );

  const initialHash = useMemo(() => currentHash, []);
  const isDirty = currentHash !== initialHash;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isSaving || showDiscardConfirm) return;
      if (fullscreenPreview) {
        setFullscreenPreview(false);
      } else if (isDirty) {
        setShowDiscardConfirm(true);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenPreview, isDirty, isSaving, showDiscardConfirm, onClose]);

  // ---- Component Helpers ----
  const addComponent = (template?: Partial<HardwareComponent>) => {
    setComponents((prev) => [
      ...prev,
      {
        id: generateId('cmp'),
        name: template?.name || 'New Component',
        category: template?.category || 'Module',
        manufacturerModel: template?.manufacturerModel || '',
        description: template?.description || '',
        voltage: template?.voltage || '3.3V',
        current: template?.current || '',
        protocol: template?.protocol || '',
        pins: template?.pins ? [...template.pins] : ['VCC', 'GND'],
        role: template?.role || 'module',
        specs: [],
      },
    ]);
  };

  const updateComponent = (id: string, patch: Partial<HardwareComponent>) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeComponent = (id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
    setConnections((prev) =>
      prev.filter((conn) => conn.sourceComponentId !== id && conn.destinationComponentId !== id)
    );
  };

  // ---- Connection Helpers ----
  const addConnection = () => {
    if (components.length < 2) {
      setError('Add at least two hardware components before creating a connection.');
      return;
    }
    const a = components[0];
    const b = components[1];
    setConnections((prev) => [
      ...prev,
      {
        id: generateId('con'),
        sourceComponentId: a.id,
        sourcePin: a.pins[0] || 'OUT',
        destinationComponentId: b.id,
        destinationPin: b.pins[0] || 'IN',
        signalType: 'GPIO',
        voltageLevel: a.voltage || '3.3V',
        purpose: '',
        explanation: '',
        wireColor: SIGNAL_COLORS.GPIO,
        status: 'active',
      },
    ]);
  };

  const updateConnection = (id: string, patch: Partial<ComponentConnection>) => {
    setConnections((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch };
        if (patch.signalType && !patch.wireColor) {
          next.wireColor = SIGNAL_COLORS[patch.signalType];
        }
        return next;
      })
    );
  };

  const removeConnection = (id: string) => {
    setConnections((prev) => prev.filter((c) => c.id !== id));
  };

  // ---- Documentation Section Helpers ----
  const moveSection = (idx: number, dir: -1 | 1) => {
    setDocSections((prev) => {
      const next = [...prev];
      const t = idx + dir;
      if (t < 0 || t >= next.length) return prev;
      [next[idx], next[t]] = [next[t], next[idx]];
      return next;
    });
  };

  const addCustomSection = () => {
    setDocSections((prev) => [
      ...prev,
      {
        id: generateId('sec'),
        key: generateId('custom'),
        title: 'Additional Notes',
        blocks: [],
      },
    ]);
  };

  const addSectionBlock = (sectionId: string, type: 'text' | 'image' | 'code' | 'technical_specs') => {
    const newBlock: ContentBlock =
      type === 'text'
        ? { id: generateId('blk'), type: 'text', content: '' }
        : type === 'image'
          ? { id: generateId('blk'), type: 'image', url: '', caption: '', alt: '' }
          : type === 'code'
            ? { id: generateId('blk'), type: 'code', code: '', language: 'cpp', filename: '', description: '' }
            : { id: generateId('blk'), type: 'technical_specs', title: 'Specifications', items: [{ label: '', value: '' }] };

    setDocSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, blocks: [...s.blocks, newBlock] } : s))
    );
  };

  const updateSectionBlock = (sectionId: string, blockId: string, patch: Partial<ContentBlock>) => {
    setDocSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              blocks: s.blocks.map((b) =>
                b.id === blockId ? ({ ...b, ...patch } as ContentBlock) : b
              ),
            }
          : s
      )
    );
  };

  const removeSectionBlock = (sectionId: string, blockId: string) => {
    setDocSections((prev) =>
      prev.map((s) =>
        s.id === sectionId ? { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) } : s
      )
    );
  };

  const handleSave = async (nextStatus: PublishStatus) => {
    setError(null);
    setSuccess(null);
    if (!title.trim()) {
      setError('Please enter a project title before saving.');
      return;
    }
    if (title.trim().length > 200) {
      setError('Project title must be 200 characters or fewer.');
      return;
    }
    if (shortDescription.trim().length > 600) {
      setError('Short description must be 600 characters or fewer.');
      return;
    }
    if (fullDescription.trim().length > 6000) {
      setError('Full description must be 6000 characters or fewer.');
      return;
    }
    if ((category.trim() || 'IoT & Robotics').length > 80) {
      setError('Category must be 80 characters or fewer.');
      return;
    }
    if (period.trim().length > 80) {
      setError('Project period must be 80 characters or fewer.');
      return;
    }

    const finalSlug = slugify(slug || title);
    if (!/^[a-z0-9-]+$/.test(finalSlug)) {
      setError('URL slug can only contain lowercase letters, numbers, and hyphens.');
      return;
    }
    const normalizedExisting = existingSlugs
      .filter((s) => s !== initialProject?.slug)
      .map((s) => s.toLowerCase());
    if (normalizedExisting.includes(finalSlug.toLowerCase())) {
      setError(`Another project already uses "/robotics/${finalSlug}". Choose a unique slug.`);
      return;
    }

    if (thumbnail.trim() && !sanitizeUrl(thumbnail)) {
      setError('Thumbnail URL must start with https://, http://, or /.');
      return;
    }
    if (githubUrl.trim() && !sanitizeUrl(githubUrl)) {
      setError('GitHub URL must start with https://, http://, or /.');
      return;
    }
    if (documentationUrl.trim() && !sanitizeUrl(documentationUrl)) {
      setError('Documentation URL must start with https://, http://, or /.');
      return;
    }
    if (demoUrl.trim() && !sanitizeUrl(demoUrl)) {
      setError('Demo URL must start with https://, http://, or /.');
      return;
    }

    setIsSaving(true);
    try {
      await saveRoboticsProject(
        {
          id: projectId,
          slug: finalSlug,
          title: title.trim(),
          category: category.trim() || 'IoT & Robotics',
          shortDescription: shortDescription.trim(),
          fullDescription: fullDescription.trim(),
          projectStatus,
          difficulty,
          period: period.trim(),
          thumbnail: thumbnail || undefined,
          thumbnailPath: thumbnailPath || undefined,
          gallery,
          githubUrl: githubUrl.trim(),
          documentationUrl: documentationUrl.trim(),
          demoUrl: demoUrl.trim(),
          components,
          connections,
          diagramSettings,
          docSections,
          status: nextStatus,
        },
        isExisting,
        nextStatus
      );
      setSuccess(nextStatus === 'published' ? 'Project published.' : 'Project draft saved.');
      onSaved(finalSlug, nextStatus);
    } catch (err) {
      setError(extractFriendlyFirebaseError(err));
    } finally {
      setIsSaving(false);
    }
  };

  // Fullscreen exact live preview overlay
  if (fullscreenPreview) {
    return (
      <div className="fixed inset-0 z-[99990] bg-[var(--bg-page)] flex flex-col">
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Fullscreen Engineering Preview · Not auto-published
            </span>
            <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate m-0">
              {draftRecord.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setFullscreenPreview(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            Exit Fullscreen
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-8">
          <div className="site-container">
            <RoboticsProjectViewer project={draftRecord} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isExisting ? 'Edit Robotics Project' : 'New Robotics Project'}
      className="fixed inset-0 z-[99950] flex items-center justify-center p-0 sm:p-3 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full h-full sm:h-[94vh] sm:max-w-6xl flex flex-col sm:rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] shadow-2xl overflow-hidden">
        {/* Top Bar with Editor / Live Preview / Fullscreen Preview / Mobile Preview */}
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight truncate m-0">
              {isExisting ? 'Edit IoT & Robotics Project' : 'New IoT & Robotics Project'}
            </h2>
            <p className="text-[11px] font-mono text-[var(--text-muted)] truncate m-0">
              /robotics/{draftRecord.slug} · {initialProject?.status || 'draft'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              <button
                type="button"
                onClick={() => setTopMode('editor')}
                className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                  topMode === 'editor'
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setTopMode('live-preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                  topMode === 'live-preview'
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Eye className="w-3 h-3" />
                Live Preview
              </button>
              <button
                type="button"
                onClick={() => setTopMode('mobile-preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                  topMode === 'mobile-preview'
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Smartphone className="w-3 h-3" />
                Mobile
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFullscreenPreview(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-3 h-3" />
              Fullscreen
            </button>

            <button
              type="button"
              onClick={() => (isDirty && !isSaving ? setShowDiscardConfirm(true) : onClose())}
              aria-label="Close project editor"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dual Editor Sub-Tabs (visible in Editor mode) */}
        {topMode === 'editor' && (
          <div className="px-4 sm:px-6 py-2 border-b border-[var(--border-subtle)] bg-[var(--accent-tint)] flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSubTab('documentation')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer whitespace-nowrap ${
                subTab === 'documentation'
                  ? 'bg-[var(--bg-surface)] border border-[var(--border-hover)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              1. Documentation Editor
            </button>
            <button
              type="button"
              onClick={() => setSubTab('engineering')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer whitespace-nowrap ${
                subTab === 'engineering'
                  ? 'bg-[var(--bg-surface)] border border-[var(--border-hover)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              2. Interactive Engineering Preview &amp; Connections ({components.length} / {connections.length})
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {error && <ToastBanner type="error" message={error} onDismiss={() => setError(null)} />}
          {success && <ToastBanner type="success" message={success} onDismiss={() => setSuccess(null)} />}

          {topMode === 'live-preview' && (
            <div className="space-y-4">
              <p className="text-xs font-mono text-[var(--text-muted)] m-0">
                Showing live preview using the exact rendering component and current project data. Previewing does not publish changes.
              </p>
              <RoboticsProjectViewer project={draftRecord} />
            </div>
          )}

          {topMode === 'mobile-preview' && (
            <div className="space-y-4 flex flex-col items-center">
              <p className="text-xs font-mono text-[var(--text-muted)] m-0">
                Responsive 390px mobile preview using actual saved/draft project data.
              </p>
              <div className="w-full max-w-[390px] rounded-3xl border-2 border-[var(--border-hover)] bg-[var(--bg-page)] p-4 shadow-xl">
                <RoboticsProjectViewer project={draftRecord} compactMobile />
              </div>
            </div>
          )}

          {/* Tab 1: Documentation Editor */}
          {topMode === 'editor' && subTab === 'documentation' && (
            <div className="space-y-8">
              {/* Project Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Project Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (!slugTouched) setSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. Autonomous Obstacle-Avoiding Rover"
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    URL Slug
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Embedded IoT, Mobile Robotics..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Project Status
                  </label>
                  <select
                    value={projectStatus}
                    onChange={(e) => setProjectStatus(e.target.value as RoboticsLifecycleStatus)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                  >
                    {['Planning', 'In Progress', 'Prototype', 'Completed', 'Archived'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Difficulty
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as RoboticsDifficulty)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                  >
                    {['Beginner', 'Intermediate', 'Advanced'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Development Period
                  </label>
                  <input
                    type="text"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    placeholder="e.g. 2026 – Present"
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Documentation URL
                  </label>
                  <input
                    type="url"
                    value={documentationUrl}
                    onChange={(e) => setDocumentationUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Demonstration Link
                  </label>
                  <input
                    type="url"
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Short Description
                  </label>
                  <textarea
                    rows={2}
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    placeholder="Brief overview displayed on project cards"
                    className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] resize-y"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <MarkdownToolbarEditor
                    label="Detailed Description (Structured Markdown)"
                    value={fullDescription}
                    onChange={setFullDescription}
                    rows={4}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <AssetUploadField
                    label="Project Thumbnail"
                    folderPath={`robotics/${projectId}`}
                    kind="image"
                    url={thumbnail}
                    onUploaded={(res) => {
                      setThumbnail(res.url);
                      setThumbnailPath(res.storagePath);
                    }}
                    onRemove={() => {
                      setThumbnail('');
                      setThumbnailPath('');
                    }}
                  />
                </div>

                {/* Project Gallery Upload */}
                <div className="sm:col-span-2 lg:col-span-3 space-y-2">
                  <AssetUploadField
                    label="Add Photo to Project Gallery"
                    folderPath={`robotics/${projectId}/gallery`}
                    kind="image"
                    onUploaded={(res) => {
                      setGallery((prev) => [
                        ...prev,
                        { url: res.url, storagePath: res.storagePath, caption: '' },
                      ]);
                    }}
                  />
                  {gallery.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {gallery.map((g, gi) => (
                        <div key={gi} className="flex items-center gap-2.5 p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                          <img src={g.url} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                          <input
                            type="text"
                            value={g.caption || ''}
                            onChange={(e) =>
                              setGallery((prev) =>
                                prev.map((item, idx) => (idx === gi ? { ...item, caption: e.target.value } : item))
                              )
                            }
                            placeholder="Photo caption"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => setGallery((prev) => prev.filter((_, idx) => idx !== gi))}
                            aria-label="Remove gallery photo"
                            className="p-1.5 text-red-500 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 15 Reorderable Documentation Sections */}
              <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                      Documentation Sections ({docSections.length})
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] m-0">
                      Reorder or populate any of the 15 engineering documentation sections. Empty sections are hidden from visitors.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addCustomSection}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Section
                  </button>
                </div>

                <div className="space-y-3">
                  {docSections.map((section, sIdx) => (
                    <details
                      key={section.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 overflow-hidden"
                    >
                      <summary className="px-4 py-3 flex items-center justify-between gap-2 cursor-pointer list-none select-none">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                            {String(sIdx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {section.title}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--text-muted)]">
                            ({section.blocks.length} {section.blocks.length === 1 ? 'block' : 'blocks'})
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.preventDefault()}>
                          <button
                            type="button"
                            disabled={sIdx === 0}
                            onClick={() => moveSection(sIdx, -1)}
                            aria-label="Move section up"
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={sIdx === docSections.length - 1}
                            onClick={() => moveSection(sIdx, 1)}
                            aria-label="Move section down"
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </summary>

                      <div className="px-4 pb-4 pt-2 border-t border-[var(--border-subtle)] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="text"
                            value={section.title}
                            onChange={(e) =>
                              setDocSections((prev) =>
                                prev.map((s) => (s.id === section.id ? { ...s, title: e.target.value } : s))
                              )
                            }
                            aria-label="Section title"
                            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-medium text-[var(--text-primary)]"
                          />
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => addSectionBlock(section.id, 'text')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
                            >
                              <Type className="w-3 h-3" /> Text
                            </button>
                            <button
                              type="button"
                              onClick={() => addSectionBlock(section.id, 'image')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
                            >
                              <ImageIcon className="w-3 h-3" /> Image
                            </button>
                            <button
                              type="button"
                              onClick={() => addSectionBlock(section.id, 'code')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
                            >
                              <Code2 className="w-3 h-3" /> Code
                            </button>
                            <button
                              type="button"
                              onClick={() => addSectionBlock(section.id, 'technical_specs')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3 h-3" /> Specs
                            </button>
                          </div>
                        </div>

                        {section.blocks.map((block) => (
                          <div key={block.id} className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                                {block.type.replace('_', ' ')}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeSectionBlock(section.id, block.id)}
                                className="text-red-500 p-1 cursor-pointer"
                                aria-label="Delete block"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>

                            {block.type === 'text' && (
                              <MarkdownToolbarEditor
                                value={(block as TextBlock).content}
                                onChange={(val) => updateSectionBlock(section.id, block.id, { content: val })}
                                rows={4}
                              />
                            )}

                            {block.type === 'image' && (
                              <div className="space-y-2">
                                <AssetUploadField
                                  label="Section Image"
                                  folderPath={`robotics/${projectId}/docs`}
                                  kind="image"
                                  url={(block as ImageBlock).url}
                                  onUploaded={(res) => updateSectionBlock(section.id, block.id, { url: res.url })}
                                  onRemove={() => updateSectionBlock(section.id, block.id, { url: '' })}
                                />
                                <input
                                  type="text"
                                  value={(block as ImageBlock).caption || ''}
                                  onChange={(e) => updateSectionBlock(section.id, block.id, { caption: e.target.value })}
                                  placeholder="Caption"
                                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                                />
                              </div>
                            )}

                            {block.type === 'code' && (
                              <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <select
                                    value={(block as CodeBlock).language || 'cpp'}
                                    onChange={(e) => updateSectionBlock(section.id, block.id, { language: e.target.value })}
                                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                                  >
                                    {CODE_LANGUAGES.map((l) => (
                                      <option key={l} value={l}>{l}</option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    value={(block as CodeBlock).filename || ''}
                                    onChange={(e) => updateSectionBlock(section.id, block.id, { filename: e.target.value })}
                                    placeholder="Filename (e.g. main.ino)"
                                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                                  />
                                </div>
                                <textarea
                                  rows={6}
                                  spellCheck={false}
                                  value={(block as CodeBlock).code}
                                  onChange={(e) => updateSectionBlock(section.id, block.id, { code: e.target.value })}
                                  placeholder="Firmware / code snippet..."
                                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                                />
                              </div>
                            )}

                            {block.type === 'technical_specs' && (
                              <div className="space-y-2">
                                {(block as TechnicalSpecsBlock).items.map((item, itIdx) => (
                                  <div key={itIdx} className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      value={item.label}
                                      onChange={(e) => {
                                        const nextItems = [...(block as TechnicalSpecsBlock).items];
                                        nextItems[itIdx] = { ...item, label: e.target.value };
                                        updateSectionBlock(section.id, block.id, { items: nextItems });
                                      }}
                                      placeholder="Parameter"
                                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                                    />
                                    <input
                                      type="text"
                                      value={item.value}
                                      onChange={(e) => {
                                        const nextItems = [...(block as TechnicalSpecsBlock).items];
                                        nextItems[itIdx] = { ...item, value: e.target.value };
                                        updateSectionBlock(section.id, block.id, { items: nextItems });
                                      }}
                                      placeholder="Value"
                                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextItems = (block as TechnicalSpecsBlock).items.filter((_, idx) => idx !== itIdx);
                                        updateSectionBlock(section.id, block.id, { items: nextItems });
                                      }}
                                      className="text-red-500 p-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextItems = [...(block as TechnicalSpecsBlock).items, { label: '', value: '' }];
                                    updateSectionBlock(section.id, block.id, { items: nextItems });
                                  }}
                                  className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  + Add Spec Row
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Interactive Engineering Preview & Connections */}
          {topMode === 'editor' && subTab === 'engineering' && (
            <div className="space-y-8">
              {/* Live Editable Engineering Diagram */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                      Live Engineering Architecture Preview
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] m-0">
                      Updates immediately as you modify components, connections, and animation settings. Drag nodes to arrange layout.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[var(--text-muted)]">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={diagramSettings.progressiveDraw}
                        onChange={(e) =>
                          setDiagramSettings((prev) => ({ ...prev, progressiveDraw: e.target.checked }))
                        }
                      />
                      Progressive draw
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={diagramSettings.animateSignals}
                        onChange={(e) =>
                          setDiagramSettings((prev) => ({ ...prev, animateSignals: e.target.checked }))
                        }
                      />
                      Signal pulses
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={diagramSettings.showPinLabels}
                        onChange={(e) =>
                          setDiagramSettings((prev) => ({ ...prev, showPinLabels: e.target.checked }))
                        }
                      />
                      Pin labels
                    </label>
                  </div>
                </div>

                <EngineeringDiagram
                  components={components}
                  connections={connections}
                  settings={diagramSettings}
                  onSettingsChange={setDiagramSettings}
                  editable
                />
              </div>

              {/* Hardware Components Manager */}
              <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                    Hardware Components ({components.length})
                  </h3>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Quick add component template"
                      defaultValue=""
                      onChange={(e) => {
                        const found = COMPONENT_TEMPLATES.find((t) => t.name === e.target.value);
                        if (found) addComponent(found);
                        e.target.value = '';
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]"
                    >
                      <option value="">+ Quick template…</option>
                      {COMPONENT_TEMPLATES.map((t) => (
                        <option key={t.name} value={t.name}>{t.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => addComponent()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Custom Component
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {components.map((comp) => (
                    <div
                      key={comp.id}
                      className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <input
                          type="text"
                          value={comp.name}
                          onChange={(e) => updateComponent(comp.id, { name: e.target.value })}
                          placeholder="Component name"
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-medium text-[var(--text-primary)]"
                        />
                        <input
                          type="text"
                          value={comp.category}
                          onChange={(e) => updateComponent(comp.id, { category: e.target.value })}
                          placeholder="Category"
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                        />
                        <input
                          type="text"
                          value={comp.manufacturerModel || ''}
                          onChange={(e) => updateComponent(comp.id, { manufacturerModel: e.target.value })}
                          placeholder="Manufacturer / Model"
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />
                        <div className="flex items-center gap-2">
                          <select
                            value={comp.role || 'module'}
                            onChange={(e) =>
                              updateComponent(comp.id, {
                                role: e.target.value as HardwareComponent['role'],
                              })
                            }
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                          >
                            {['power', 'controller', 'driver', 'sensor', 'actuator', 'display', 'module'].map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => removeComponent(comp.id)}
                            aria-label={`Remove ${comp.name}`}
                            className="p-1.5 rounded-lg border border-red-500/20 text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <input
                          type="text"
                          value={comp.voltage || ''}
                          onChange={(e) => updateComponent(comp.id, { voltage: e.target.value })}
                          placeholder="Voltage (e.g. 3.3V or 5V)"
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />
                        <input
                          type="text"
                          value={comp.current || ''}
                          onChange={(e) => updateComponent(comp.id, { current: e.target.value })}
                          placeholder="Current (e.g. 240mA)"
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />
                        <input
                          type="text"
                          value={comp.protocol || ''}
                          onChange={(e) => updateComponent(comp.id, { protocol: e.target.value })}
                          placeholder="Protocol (I2C, SPI, PWM...)"
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />
                        <input
                          type="url"
                          value={comp.datasheetUrl || ''}
                          onChange={(e) => updateComponent(comp.id, { datasheetUrl: e.target.value })}
                          placeholder="Datasheet URL"
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />

                        <input
                          type="text"
                          value={comp.pins.join(', ')}
                          onChange={(e) =>
                            updateComponent(comp.id, {
                              pins: e.target.value
                                .split(',')
                                .map((p) => p.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="Pins (comma-separated: VCC, GND, SDA, SCL)"
                          className="sm:col-span-2 lg:col-span-4 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />

                        <textarea
                          rows={2}
                          value={comp.description || ''}
                          onChange={(e) => updateComponent(comp.id, { description: e.target.value })}
                          placeholder="Component description / role in circuit"
                          className="sm:col-span-2 lg:col-span-4 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                        />
                      </div>

                      <AssetUploadField
                        label="Component Photograph (Optional)"
                        folderPath={`robotics/${projectId}/components`}
                        kind="image"
                        url={comp.photoUrl}
                        onUploaded={(res) =>
                          updateComponent(comp.id, { photoUrl: res.url, photoPath: res.storagePath })
                        }
                        onRemove={() => updateComponent(comp.id, { photoUrl: '', photoPath: '' })}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Connection Manager */}
              <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                    Connections ({connections.length})
                  </h3>
                  <button
                    type="button"
                    onClick={addConnection}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Connection
                  </button>
                </div>

                <div className="space-y-3">
                  {connections.map((conn) => (
                    <div
                      key={conn.id}
                      className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <select
                          aria-label="Source component"
                          value={conn.sourceComponentId}
                          onChange={(e) => updateConnection(conn.id, { sourceComponentId: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                        >
                          {components.map((c) => (
                            <option key={c.id} value={c.id}>From: {c.name}</option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={conn.sourcePin}
                          onChange={(e) => updateConnection(conn.id, { sourcePin: e.target.value })}
                          placeholder="Source pin"
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />

                        <select
                          aria-label="Destination component"
                          value={conn.destinationComponentId}
                          onChange={(e) => updateConnection(conn.id, { destinationComponentId: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                        >
                          {components.map((c) => (
                            <option key={c.id} value={c.id}>To: {c.name}</option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={conn.destinationPin}
                            onChange={(e) => updateConnection(conn.id, { destinationPin: e.target.value })}
                            placeholder="Dest pin"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => removeConnection(conn.id)}
                            aria-label="Remove connection"
                            className="p-1.5 rounded-lg border border-red-500/20 text-red-500 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <select
                          aria-label="Signal type"
                          value={conn.signalType}
                          onChange={(e) => updateConnection(conn.id, { signalType: e.target.value as SignalType })}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        >
                          {SIGNAL_TYPES.map((sig) => (
                            <option key={sig} value={sig}>{sig}</option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={conn.voltageLevel}
                          onChange={(e) => updateConnection(conn.id, { voltageLevel: e.target.value })}
                          placeholder="Voltage (e.g. 3.3V)"
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        />

                        <select
                          aria-label="Connection status"
                          value={conn.status}
                          onChange={(e) => updateConnection(conn.id, { status: e.target.value as ConnectionStatus })}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)]"
                        >
                          <option value="active">Active</option>
                          <option value="planned">Planned</option>
                          <option value="optional">Optional</option>
                          <option value="verify">Needs Verification</option>
                        </select>

                        <input
                          type="color"
                          aria-label="Wire color"
                          value={conn.wireColor || SIGNAL_COLORS[conn.signalType]}
                          onChange={(e) => updateConnection(conn.id, { wireColor: e.target.value })}
                          className="w-full h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] cursor-pointer p-0.5"
                        />

                        <input
                          type="text"
                          value={conn.purpose}
                          onChange={(e) => updateConnection(conn.id, { purpose: e.target.value })}
                          placeholder="Connection purpose (e.g. I2C clock line)"
                          className="sm:col-span-2 lg:col-span-4 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                        />

                        <textarea
                          rows={2}
                          value={conn.explanation || ''}
                          onChange={(e) => updateConnection(conn.id, { explanation: e.target.value })}
                          placeholder="Technical explanation shown when a visitor clicks this wire"
                          className="sm:col-span-2 lg:col-span-4 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => (isDirty && !isSaving ? setShowDiscardConfirm(true) : onClose())}
            className="px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave('draft')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              Save Draft
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave('published')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-mono font-medium hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {isSaving ? 'Saving…' : initialProject?.status === 'published' ? 'Update Published' : 'Publish'}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showDiscardConfirm}
        title="Discard unsaved changes?"
        message="You have unsaved edits in this project. Closing now will lose those changes."
        confirmLabel="Discard"
        isDestructive
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onClose();
        }}
        onCancel={() => setShowDiscardConfirm(false)}
      />
    </div>
  );
};
