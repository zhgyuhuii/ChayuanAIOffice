export {
  GensparkPanel,
  GensparkChat,
  GensparkEmptyState,
  GensparkComposer,
  GensparkLoginButton,
  GensparkRetryIcon,
  GensparkMark,
  IconSidebarCollapse,
  IconNewChat,
} from './GensparkPanel'
export { shortFileError } from './file-error'
// LOCAL(2026-12-12, main@a782d0a5f): 失败详情带首个堆栈帧（R51 真机排障），见 file-error-origin.ts
export { errorOrigin, fileErrorDetail } from './file-error-origin'
export { AiPanelSideButton } from './AiPanelSideButton'
export { FilesPane, FilesEdgeTab, type FilesPaneProps } from './files-pane/FilesPane'
export { tFilesPane } from './files-pane/strings'
export type { FilesPaneApi } from './files-pane/types'
export { AiComposer } from './AiComposer'
export { AiQueueStrip } from './AiQueueStrip'
export { useChatRunQueue, type ChatRunQueue, type QueuedChatMessage } from './chat-run-queue'
export { AI_QUEUE_LABELS, type AiQueueStripLabels } from './strings-ai-queue'
export { AI_SKILLS_LABELS, type AiSkillsLabels } from './strings-ai-skills'
export { AiSkillsMenu, AiSkillChips, type AiSkillsMenuEntry } from './AiSkillsMenu'
export {
  AiUsageChip,
  addTokenUsage,
  formatTokenCount,
  usageTipLines,
  type AiTokenUsageView,
} from './AiUsageChip'
export { AI_USAGE_LABELS, type AiUsageLabels } from './strings-ai-usage'
export { AiScopeQuote, type AiScopeQuoteData } from './AiScopeQuote'
export {
  AI_CUSTOM_FONT_MAX_PX,
  AI_CUSTOM_FONT_MIN_PX,
  AI_FONT_BASE_PX,
  AI_FONT_SIZES,
  DEFAULT_AI_PANEL_PREFS,
  aiPanelFontPx,
  clampAiCustomFontSize,
  isAiFontSize,
  normalizeAiPanelPrefs,
  type AiFontSize,
  type AiPanelPrefs,
  type AiPanelSide,
} from './ai-panel-prefs'
export {
  applyAiPanelPrefs,
  aiPanelInitiallyOpen,
  rememberAiPanelOpen,
  useAiPanelPrefs,
  useAiSidebarEnabled,
  aiPanelWidthAtPointer,
} from './ai-panel-prefs-store'
export {
  ColorPicker,
  ColorPickerThemeContext,
  THEME_COLORS,
  THEME_COLOR_SHADES,
  STANDARD_COLORS,
  type ColorPickerProps,
  type ColorPickerStrings,
  type ColorSwatch,
  type ThemeColorPick,
  type ThemePaletteCell,
} from './color-picker'
export { installScreenTips } from './screentip'
export { COMPRESS_PRESETS, compressImageForDisplay, type CompressPresetId } from './image-compress'
export { insertImageStrings } from './insert-image-strings'
export { installAnchorPanelFallback } from './anchor-fallback'
export {
  SentAttachments,
  truncateCardName,
  formatAttachmentSize,
  AttachmentCardIcon,
  ATTACHMENT_IMAGE_EXTS,
  fileImageIcon,
  fileGeneralIcon,
  fileDocumentIcon,
  type AiAttachmentLike,
} from './ai-attachments'
export {
  AI_PANEL_WIDTH_DEFAULT,
  AI_PANEL_WIDTH_MIN,
  AI_PANEL_WIDTH_MAX,
  maxAiPanelWidth,
  clampAiPanelWidth,
  loadAiPanelWidth,
  saveAiPanelWidth,
} from './ai-panel-width'
export {
  installPopoverDismiss,
  pushEscapeLayer,
  useDismissablePopover,
  useEscapeLayer,
  useEscapeToClose,
  type PopoverDismissOptions,
} from './popover-dismiss'
export { Dropdown, type DropdownOption } from './dropdown'
export {
  FindPanel,
  type FindFocusRequest,
  type FindPanelStrings,
  type FindTarget,
} from './find-panel'
export { findInText, foldCase, isWordChar, type FindOptions } from './find-text'
export {
  useRibbonCollapse,
  RibbonCollapseButton,
  RibbonExpandButton,
  isRibbonCompactShortcut,
  isRibbonToggleShortcut,
  readRibbonCollapsed,
  readRibbonDensity,
  RIBBON_COMPACT_SHORTCUT,
  RIBBON_TOGGLE_SHORTCUT,
  type RibbonCollapse,
  type RibbonCollapseLabels,
  type RibbonDensity,
} from './ribbon-collapse'
export { RibbonEdgeScroll, ribbonEdges, type RibbonEdges } from './ribbon-edge-scroll'
export { ribbonMotionRunning, withRibbonMotion, type RibbonMotionSpec } from './ribbon-fit-motion'
export { AiTypingIndicator } from './AiTypingIndicator'
<<<<<<< HEAD
export {
  DockShell,
  isMacStandaloneWindow,
  type DockChrome,
  type DockLabels,
  type DockLayoutState,
  type DockPosition,
  type DockRect,
  type DockShellProps,
} from './DockShell'
export { PanelTabs, usePanelTab, type PanelTabItem, type PanelTabsProps } from './PanelTabs'
// LOCAL(2026-09-21, d8201ad0): 多会话公共层(B 区)
export {
  useAiConversations,
  type AiActiveTab,
  type AiConversationMeta,
  type AiConversationsScope,
  type ConversationsApi,
  type UseAiConversations,
} from './useAiConversations'
export { AiHistoryList, formatRelativeTime, type AiHistoryListLabels } from './AiHistoryList'
export { AiHistoryPopover, type AiHistoryPopoverLabels } from './AiHistoryPopover'
export { AiTabConfirm } from './AiTabConfirm'
export { AiConversationsEmpty, type AiConversationsEmptyLabels } from './AiConversationsEmpty'
export { AI_CONTINUE_INSTRUCTION } from './aiContinuation'
export { ChayuanAiMark } from './ChayuanAiMark'
export { IconSend, IconStop, type IconProps } from './icons'
=======
export { AiRollbackButton, AiRolledBackNote } from './AiRollbackButton'
export {
  boundRollbackPoints,
  markRolledBack,
  settleRolledBack,
  unmarkRolledBack,
  type RollbackEntry,
} from './ai-rollback-points'
export {
  AiWorkSession,
  formatWorkDuration,
  planWorkSessions,
  type AiWorkSessionPlan,
  type AiWorkStep,
} from './AiWorkSession'
export {
  IconAiSpark,
  IconComposerEnter,
  IconComposerStop,
  IconSend,
  IconStop,
  type IconProps,
} from './icons'
>>>>>>> b3344adee (Sync snapshot (2026-12-17) (#3256))
export { InkPenGlyph, type InkPenGlyphKind } from './ink-pen-glyph'
export { Markdown, type MarkdownNav } from './Markdown'
export { MessageActions } from './MessageActions'
export { ChatMedia, type ChatMediaPayload } from './ChatMedia'
export {
  FILE_NAV_SCHEME,
  createFileNav,
  fileNavHref,
  parseFileNavHref,
  type FileNavTarget,
} from './file-nav'
export { isSymbolFontFamily } from './symbol-fonts'
export { suggestFileName, type SuggestFileNameOptions } from './ai-naming-client'
export {
  BUILTIN_FONT_FAMILIES,
  fontFamiliesFor,
  partitionFontFamilies,
  systemFamiliesBesidesCandidates,
} from './font-list'
export {
  WORDART_PRESETS,
  wordArtSolidColor,
  wordArtStrokePx,
  type WordArtPreset,
} from './wordart-presets'
export { ModelPickerButton, type ModelPickerButtonProps } from './ModelPickerButton'

export {
  KbPickerButton,
  useKbAugment,
  useKbSelection,
  type KbPickerButtonProps,
} from './kb/KbPickerButton'
export {
  kbBridge,
  kbBudget,
  kbDiscover,
  kbDoc,
  kbFile,
  kbGetSource,
  kbRetrieve,
  kbSearchGroups,
  kbSelectedIds,
  setKbBudget,
  setKbSelectedIds,
  kbSetOrigin,
  type KbBridgeApi,
  type KbCitation,
  type KbDiscoverPayload,
  type KbDocPayload,
  type KbFilePayload,
  type KbSourceState,
} from './kb/kb-api'
export { renderCitationChips } from './kb/kb-cite'
export { KbCitePreview } from './kb/KbCitePreview'
export { kbStrings, type KbStrings } from './kb/kb-strings'
export { MediaModelPicker, type MediaModelPickerProps } from './MediaModelPicker'
export { CapabilitySettingsPage, type CapabilitySettingsPageProps } from './CapabilitySettingsPage'
export { capabilitySettingsStrings } from './capability-settings-strings'
export { VendorLogo, type VendorLogoProps } from './VendorLogo'
export { USER_LOGIN_READY } from './feature-flags'
export {
  decideIsMobile,
  mobileQueries,
  readUIMode,
  useIsMobile,
  useUIMode,
  type MediaQuerySnapshot,
  type MediaQuerySource,
  type UIMode,
  type UIModeResult,
  type UseIsMobileOptions,
  type UseUIModeOptions,
} from './use-is-mobile'
export {
  CropDialog,
  CutoutDialog,
  cropImagePng,
  DEFAULT_CUTOUT_TOLERANCE,
  type CropFractions,
  type ImageDialogLabels,
} from './image-dialogs'
export { ImageViewer, type ImageViewerLabels } from './image-viewer'
export {
  removeBackground,
  sampleBackgroundColors,
  type CutoutResult,
  type PixelImage,
  type RGB,
} from './cutout'
export {
  encodeAutoSaveOverride,
  isAutoSaveDefault,
  NO_AUTO_SAVE_DEFAULT,
  resolveAutoSave,
  useAutoSavePref,
  type AutoSaveDefault,
  type AutoSaveDefaultApi,
} from './auto-save-pref'
export {
  NOTCH,
  clampZoom,
  createWheelPager,
  createZoomWheelClassifier,
  notchStep,
  type ZoomWheelIntent,
} from './wheel-zoom'
export { CROP_EDGE_LABELS } from './strings-crop-edges'
export { trapTab, useModalKeys } from './modal-keys'
export { ShapePreview, SHAPE_GALLERY_GROUPS } from './shape-gallery'
// adapted: 上游 36747fca/8feee6ae 新公共件（AiModelPicker/ProviderLogo/redact-label）并集收入
export { AiModelPicker, type AiModelPickerBridge } from './AiModelPicker'
export {
  aiModelPickerGroups,
  aiModelPickerSelection,
  withAiModelSelection,
  type AiModelPickerGroup,
  type AiModelPickerSelection,
} from './ai-model-picker-options'
export { ProviderLogo } from './provider-logos'
export { useRedactLabelField } from './use-redact-label'
export type { RedactLabelField } from './use-redact-label'
export { useScrollWindow } from './scroll-window'
export { createImeEnterGuard, useImeEnterGuard, type ImeEnterGuard } from './ime-enter'
// LOCAL(2026-11-19, main@b4f4499d3): ZCode-style chrome icons + editor side pane
// for the home/editor visual-consistency project
// (docs/plans/2026-11-19-zcode-ui-consistency.md)
export {
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  EllipsisIcon,
  FolderIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  ListFilterIcon,
  MessageCirclePlusIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from './zcode-icons'
export {
  EditorFilesPane,
  SidePaneToggleButton,
  editorSidePaneTitle,
  useEditorSidePane,
} from './editor-side-pane/EditorFilesPane'
export { FileTypeIcon } from './zcode-icons'
export { IS_MAC_PLATFORM, isCommandKey } from './command-key'
