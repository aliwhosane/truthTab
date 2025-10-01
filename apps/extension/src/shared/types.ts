/**
 * Shared TypeScript types for TruthTab Chrome Extension
 */

export enum MessageType {
  // Ping/Pong for connection testing
  PING = 'PING',
  PONG = 'PONG',

  // Content analysis messages
  START_ANALYSIS = 'START_ANALYSIS',
  ANALYZE_CONTENT = 'ANALYZE_CONTENT',
  ANALYSIS_COMPLETE = 'ANALYSIS_COMPLETE',
  CONTENT_ANALYZED = 'CONTENT_ANALYZED',
  CONTENT_SCRIPT_READY = 'CONTENT_SCRIPT_READY',

  // Text selection messages
  TEXT_SELECTED = 'TEXT_SELECTED',
  TEXT_SELECTION_CLEARED = 'TEXT_SELECTION_CLEARED',

  // Context menu messages
  CONTEXT_MENU_CLICKED = 'CONTEXT_MENU_CLICKED',
  UPDATE_CONTEXT_MENU = 'UPDATE_CONTEXT_MENU',
  SETUP_CONTEXT_MENU = 'SETUP_CONTEXT_MENU',
  CLEANUP_CONTEXT_MENU = 'CLEANUP_CONTEXT_MENU',
  UPDATE_CONTEXT_MENU_STATE = 'UPDATE_CONTEXT_MENU_STATE',

  // Configuration messages
  CONFIG_UPDATE = 'CONFIG_UPDATE',
  UPDATE_CONFIG = 'UPDATE_CONFIG',
  GET_CONTENT_STATE = 'GET_CONTENT_STATE',
  REFRESH_CONTENT = 'REFRESH_CONTENT',

  // Fact-checking messages
  FACT_CHECK_TEXT = 'FACT_CHECK_TEXT',
  FACT_CHECK_REQUEST = 'FACT_CHECK_REQUEST',
  FACT_CHECK_COMPLETE = 'FACT_CHECK_COMPLETE',

  // Keyboard and Icon Trigger Messages
  FACT_CHECK_SELECTION_SHORTCUT = 'FACT_CHECK_SELECTION_SHORTCUT',
  TOGGLE_FACT_CHECK_MODE = 'TOGGLE_FACT_CHECK_MODE',

  // Floating card UI messages
  TOGGLE_FLOATING_CARD = 'TOGGLE_FLOATING_CARD',
  SHOW_FLOATING_CARD = 'SHOW_FLOATING_CARD',
  HIDE_FLOATING_CARD = 'HIDE_FLOATING_CARD',

  // Extension status
  GET_EXTENSION_STATUS = 'GET_EXTENSION_STATUS',
  EXTENSION_UPDATED = 'EXTENSION_UPDATED',
  CONTENT_SCRIPT_ERROR = 'CONTENT_SCRIPT_ERROR',
}

export interface ExtensionMessage {
  type: MessageType;
  source?: 'popup' | 'content' | 'background';
  timestamp?: number;
  data?: any;
}

export interface AnalysisRequest {
  type: MessageType.ANALYZE_CONTENT;
  content: string[];
  url: string;
  timestamp: number;
}

export interface AnalysisResult {
  url: string;
  timestamp: number;
  contentBlocks: number;
  status: 'analyzing' | 'analyzed' | 'error';
  confidence?: number;
  claims?: ClaimAnalysis[];
}

export interface FactCheckRequest {
  type: MessageType.FACT_CHECK_REQUEST;
  text: string;
  url: string;
  timestamp: number;
}

export interface FactCheckResult {
  text: string;
  url: string;
  timestamp: number;
  confidence: number;
  verdict: 'true' | 'false' | 'partially_true' | 'needs_verification' | 'disputed';
  sources: FactCheckSource[];
  status: 'processing' | 'completed' | 'error';
  reasoning?: string;
}

export interface ClaimAnalysis {
  text: string;
  confidence: number;
  verdict: 'true' | 'false' | 'partially_true' | 'needs_verification' | 'disputed';
  sources: FactCheckSource[];
  reasoning: string;
}

export interface FactCheckSource {
  title: string;
  url: string;
  domain: string;
  credibility: number;
  relevance: number;
  excerpt?: string;
  publishedDate?: string;
  bias?: 'Left-Leaning' | 'Center' | 'Right-Leaning' | 'Mixed' | 'Unknown';
  supportsClaim?: boolean; // true if supports, false if contradicts, undefined if neutral
}

export interface ExtensionSettings {
  extensionEnabled: boolean;
  autoAnalysis: boolean;
  confidenceThreshold: number;
  installedTimestamp: number;
  apiEndpoint?: string;
  debugMode?: boolean;

  // User Preferences (Story 3.5)
  userPreferences: UserPreferences;
}

export interface UserPreferences {
  // Verification sensitivity
  verificationSensitivity: number; // 0-100 scale
  claimDetectionThreshold: number; // Minimum confidence for claim detection

  // Display preferences
  displayPreferences: DisplayPreferences;

  // Keyboard shortcuts
  keyboardShortcuts: KeyboardShortcuts;

  // Content display toggles
  showBiasIndicators: boolean;
  showSourceCount: boolean;
  showDisclaimers: boolean;
  showTimestamps: boolean;

  // Floating card preferences
  cardPreferences: CardPreferences;
}

export interface DisplayPreferences {
  // Information density: compact, normal, detailed
  informationDensity: 'compact' | 'normal' | 'detailed';

  // Maximum sources to display
  maxSourcesDisplayed: number;

  // Card size preference
  cardSize: 'small' | 'medium' | 'large';

  // Position behavior
  rememberPosition: boolean;
  snapToEdges: boolean;

  // Theme
  theme: 'auto' | 'light' | 'dark';

  // Animations
  enableAnimations: boolean;
}

export interface KeyboardShortcuts {
  // Fact-check selected text
  factCheckSelection: string; // e.g., "Ctrl+Shift+F"

  // Toggle fact-check mode
  toggleFactCheckMode: string; // e.g., "Ctrl+Shift+T"

  // Toggle floating card
  toggleFloatingCard: string; // e.g., "Ctrl+Shift+C"

  // Close floating card
  closeFloatingCard: string; // e.g., "Escape"
}

export interface CardPreferences {
  // Default position
  defaultPosition: 'smart' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';

  // Auto-hide behavior
  autoHideDelay: number; // milliseconds, 0 = never auto-hide

  // Minimize on outside click
  minimizeOnOutsideClick: boolean;

  // Show progress indicators
  showProgressIndicators: boolean;

  // Dragging behavior
  enableDragging: boolean;
}

export interface TabInfo {
  id: number;
  url: string;
  title?: string;
  analyzed: boolean;
  analysisTimestamp?: number;
  claimsFound: number;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  context: string;
  timestamp: number;
  data?: any;
}

// Content script types
export interface SelectionValidation {
  isValid: boolean;
  reason?: string;
  confidence: number;
  wordCount: number;
  hasFactualContent: boolean;
}

export interface SelectionContext {
  selectedText: string;
  pageMetadata: PageMetadata;
  selectionRect?: DOMRect;
  textNodes?: TextNodeInfo[];
  timestamp: number;
}

export interface PageMetadata {
  title: string;
  url: string;
  domain: string;
  author?: string;
  publishedDate?: Date;
  siteName?: string;
  description?: string;
}

export interface TextNodeInfo {
  text: string;
  element: Element;
  offset: number;
  length: number;
}

export interface ContentAnalysis {
  isSupported: boolean;
  confidence: number;
  contentType: string;
  hasMainContent: boolean;
  wordCount: number;
  quality?: string;
  reasons?: string[];
  patterns?: string[];
  restrictions?: string[];
  urlPatterns?: string[];
  hasMetadata?: boolean;
}

export interface SiteCompatibility {
  isSupported: boolean;
  confidence: number;
  siteName: string;
  usedFallback?: boolean;
  patterns?: string[];
  issues?: string[];
}