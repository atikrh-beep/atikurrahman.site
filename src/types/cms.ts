import { ContentBlock } from './contentBlocks.ts';

export type PublishStatus = 'draft' | 'published';

export type RoboticsLifecycleStatus =
  | 'Planning'
  | 'In Progress'
  | 'Prototype'
  | 'Completed'
  | 'Archived';

export type RoboticsDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type SignalType =
  | 'GPIO'
  | 'I2C'
  | 'SPI'
  | 'UART'
  | 'PWM'
  | 'Analog'
  | 'Digital'
  | 'Power'
  | 'Ground'
  | 'Custom';

export type AchievementCategory =
  | 'Competitive Programming'
  | 'Hackathons'
  | 'Workshops'
  | 'Academic Achievements'
  | 'Technical Certifications'
  | 'Robotics'
  | 'Research'
  | 'Other';

export const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = [
  'Competitive Programming',
  'Hackathons',
  'Workshops',
  'Academic Achievements',
  'Technical Certifications',
  'Robotics',
  'Research',
  'Other',
];

export const SIGNAL_TYPES: SignalType[] = [
  'GPIO',
  'I2C',
  'SPI',
  'UART',
  'PWM',
  'Analog',
  'Digital',
  'Power',
  'Ground',
  'Custom',
];

export const SIGNAL_COLORS: Record<SignalType, string> = {
  Power: '#EF4444',
  Ground: '#6B7280',
  I2C: '#3B82F6',
  SPI: '#8B5CF6',
  UART: '#F59E0B',
  PWM: '#EC4899',
  Analog: '#10B981',
  Digital: '#06B6D4',
  GPIO: '#14B8A6',
  Custom: '#A855F7',
};

export interface NoteRecord {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  category: string;
  tags?: string[];
  coverImage?: string;
  coverImagePath?: string;
  blocks: ContentBlock[];
  status: PublishStatus;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number | null;
  createdBy: string;
}

export interface HardwareComponentSpec {
  label: string;
  value: string;
}

export interface HardwareComponent {
  id: string;
  name: string;
  category: string;
  manufacturerModel?: string;
  description?: string;
  photoUrl?: string;
  photoPath?: string;
  datasheetUrl?: string;
  voltage?: string;
  current?: string;
  protocol?: string;
  pins: string[];
  specs?: HardwareComponentSpec[];
  role?: 'power' | 'controller' | 'sensor' | 'actuator' | 'display' | 'driver' | 'module';
}

export type ConnectionStatus = 'active' | 'optional' | 'planned' | 'verify';

export interface ComponentConnection {
  id: string;
  sourceComponentId: string;
  sourcePin: string;
  destinationComponentId: string;
  destinationPin: string;
  signalType: SignalType;
  voltageLevel: string;
  purpose: string;
  explanation?: string;
  wireColor?: string;
  status: ConnectionStatus;
}

export interface DiagramNodePosition {
  x: number;
  y: number;
}

export interface DiagramSettings {
  animateSignals: boolean;
  progressiveDraw: boolean;
  showPinLabels: boolean;
  showAllConnections: boolean;
  nodePositions?: Record<string, DiagramNodePosition>;
}

export interface RoboticsDocSection {
  id: string;
  key: string;
  title: string;
  blocks: ContentBlock[];
}

export const DEFAULT_DOC_SECTION_TEMPLATES: { key: string; title: string }[] = [
  { key: 'overview', title: 'Project Overview' },
  { key: 'objectives', title: 'Objectives' },
  { key: 'hardware-architecture', title: 'Hardware Architecture' },
  { key: 'software-architecture', title: 'Software Architecture' },
  { key: 'component-specifications', title: 'Component Specifications' },
  { key: 'circuit-connections', title: 'Circuit Connections' },
  { key: 'pin-configuration', title: 'Pin Configuration' },
  { key: 'firmware-code', title: 'Firmware and Code' },
  { key: 'mathematical-concepts', title: 'Mathematical Concepts' },
  { key: 'engineering-principles', title: 'Engineering Principles' },
  { key: 'development-process', title: 'Development Process' },
  { key: 'challenges-solutions', title: 'Challenges and Solutions' },
  { key: 'testing-results', title: 'Testing Results' },
  { key: 'project-gallery', title: 'Project Gallery' },
  { key: 'future-improvements', title: 'Future Improvements' },
];

export interface RoboticsGalleryItem {
  url: string;
  storagePath?: string;
  caption?: string;
  alt?: string;
}

export interface RoboticsProjectRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  shortDescription: string;
  fullDescription?: string;
  projectStatus: RoboticsLifecycleStatus;
  difficulty: RoboticsDifficulty;
  period?: string;
  thumbnail?: string;
  thumbnailPath?: string;
  gallery?: RoboticsGalleryItem[];
  githubUrl?: string;
  documentationUrl?: string;
  demoUrl?: string;
  components: HardwareComponent[];
  connections: ComponentConnection[];
  diagramSettings: DiagramSettings;
  docSections: RoboticsDocSection[];
  status: PublishStatus;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number | null;
  createdBy: string;
}

export interface AchievementRecord {
  id: string;
  title: string;
  organization: string;
  eventName?: string;
  category: AchievementCategory;
  date: string;
  description?: string;
  details?: string;
  certificateImageUrl?: string;
  certificateImagePath?: string;
  certificatePdfUrl?: string;
  certificatePdfPath?: string;
  certificatePdfName?: string;
  verificationUrl?: string;
  status: PublishStatus;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number | null;
  createdBy: string;
}

export interface ResumeRecord {
  id: string;
  title: string;
  version: string;
  description?: string;
  pdfUrl?: string;
  storagePath?: string;
  fileName?: string;
  fileSize?: number;
  status: PublishStatus;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number | null;
  createdBy: string;
}

export interface ElectricalAdvisory {
  id: string;
  severity: 'warning' | 'caution' | 'info';
  title: string;
  message: string;
  connectionIds?: string[];
  componentIds?: string[];
}
