// vite dev 把 CJS 依赖的 import 变成就地解构,react 的具名导出必须先于
// 下面这行 lazy() 出现,否则启动即 TDZ(Cannot access 'lazy' before initialization)
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
// LOCAL(2026-09-21, d8201ad0): 多会话对话池 + 每会话隐藏宿主(B 区)
import {
  useAiConversations,
  type AiActiveTab,
} from '@chaoffice/ui'
import {
  AiSheetsConversation,
  type SheetsConversationHandle,
  type SheetsConversationView,
} from './ai/AiSheetsConversation'
// 惰性加载:设计器拖 1MB 示例库(chart-kit data/examples.json),点开才拉,不进表格启动图
const ChartDesignerModal = lazy(() =>
  import('@chaoffice/chart-kit/designer').then((m) => ({ default: m.ChartDesignerModal })),
)
import { pushBulkFillUndo } from './bulk-fill-undo'
import { focusWorksheet } from './sheet-focus'
import { SHEET_ZOOM_BASE, clampZoomPercent, percentFromRatio, ratioFromPercent } from './zoom-range'
import {
  activateFormulaClosure,
  applyDefinedNames,
  applyFormatPatchToRange,
  applyWorkbookNotes,
  cellValueBounds,
  clearLazyState,
  columnLetter,
  disposeVisuals,
  ensureLazyRangeLoaded,
  formulaClosureStatus,
  journalRangeSnapshot,
  lazyWorkbookCellReader,
  loadSnapshotIntoUniver,
  loadVisibleRange,
  getScrollAnchor,
  loadWorkbookSkeleton,
  matrixBounds,
  modelCellValue,
  navigateToAnchor,
  workbookStructureLocked,
  queueFormulaRecalc,
  queueSparklineInstall,
  resolveRenderedSheetId,
  recalcOverBudgetAtOpen,
  RECALC_MAX_FAILURES,
  queueVisualInstall,
  sheetOutline,
  syncUniver,
  univerDefinedNames,
  installFindRevealFix,
  installInjectorResolutionGuard,
  installWrapMeasureLifecycle,
  sniffImageMime,
  absRangeRef,
  protectSheetGuard,
  applyAiHyperlink,
  readCopySourceDirect,
  applyJournalOverlay,
  applyAiDataValidation,
  measureImage,
  pinStreamedPrecedents,
  pushVisualUndo,
  applyAiConditionalFormat,
  applyRangeInLoadedChunks,
  applyFilterCriteria,
  noteSidecarCrash,
} from './univer-sync'
import { installEditorScrollFollow } from './editor-scroll-follow'
import { installCellModeWatch, type CellMode } from './cell-mode'
import { installHeaderEcho } from './header-echo'
import { installGridGrowth } from './grid-growth'
import {
  HELD_FREEZE_MUTATION,
  installSplit,
  isViewSplit,
  type SplitController,
} from './sheet-split'
import {
  panesOfFreeze,
  pinnedColumnBand,
  pinnedPanes,
  pinnedRowBand,
  setSplitPanes,
} from './pinned-panes'
import { installVirtualScrollbar } from './virtual-scrollbar'
import { installFloatDomScrollbarClip } from './float-dom-scrollbar-clip'
// Excel's scrollbar rail; patched at import, before the first sheet renders
import './scrollbar-track'
import { installCanvasResize } from './canvas-resize'
import {
  pollUntilReady,
  runHeadlessRendererExport,
} from '@chaoffice/electron-utils/headless-export'
import {
  installJournalSuppressionUndoFilter,
  installLoadAutoHeightGate,
  journalSuppression,
  lazySheetMeta,
  lazySheetScreenExtent,
  type ActiveWorkbook,
  type LazyWorkbookState,
  type UniverRuntime,
  type UniverWorksheet,
  aiBulkUndoGate,
} from './univer-state'
import { applyChangePlan, planFromOps, type OpExecutorContext, richCellText } from './op-executor'
import { installSheetsMcpBridge, type McpSheetHandlers } from './mcp-bridge'
import {
  renameChartRefsForSheet,
  applyAiTableRowAdd,
  applyAiTableAdd,
  applyAiPivotAdd,
  applyAiTableRowDelete,
  applyAiTableColumnDelete,
  applyAiTableColumnAdd,
} from './workbook-ops'
import {
  proposeOperations as proposeOperationsImpl,
  runDeterministicPlan as runDeterministicPlanImpl,
  structuralDeleteFormulaErrorSync,
  type PlanContext,
  streamedRefSheetList,
  carryCopyFormulasPlan,
  lazyGateError,
  type StreamedRefSheet,
  structuralDeleteFormulaError,
  collectStreamedFormulaPrecedents,
} from './plan-operations'
import {
  registerCellFontAliases,
  untilCellFontsLoaded,
  workbookFontFamilies,
} from './cell-font-fallback'
import { isNumericIdentifierText } from './cell-warning'
import { consumePendingUndoCarry, undoStackDepth } from './undo-carry'
import { addTokenUsage, useAutoSavePref, useKbAugment, ImageViewer, type AiTokenUsageView } from '@chaoffice/ui'
import { createSaveGate, shouldRunSaveTick } from './save-scheduler'
// ILayoutService lives in the UI layer, not core (upstream: @univerjs/ui;
// local convention re-exports it via the core preset).
import { ILayoutService } from '@univerjs/preset-sheets-core'

import {
  CellValueType,
  getNumfmtParseValueFilter,
  BooleanNumber,
  ICommandService,
  InterceptorEffectEnum,
  isRealNum,
  IUndoRedoService,
  IUniverInstanceService,
  LocaleType,
  UniverInstanceType,
  Workbook,
  mergeLocales,
  RANGE_TYPE,
  ThemeService,
  type ICellData,
  type IRange,
  type IStyleData,
} from '@univerjs/core'
import { FormulaExecutedStateType } from '@univerjs/engine-formula'
import { FindReplaceController, IFindReplaceService } from '@univerjs/find-replace'
import { UniverSheetsConditionalFormattingPreset } from '@univerjs/preset-sheets-conditional-formatting'
import UniverPresetSheetsConditionalFormattingEnUS from '@univerjs/preset-sheets-conditional-formatting/locales/en-US'
import '@univerjs/preset-sheets-conditional-formatting/lib/index.css'
import {
  INTERCEPTOR_POINT,
  SheetInterceptorService,
  SheetPermissionCheckController,
  UniverSheetsCorePreset,
} from '@univerjs/preset-sheets-core'
import UniverPresetSheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US'
import { UniverSheetsDataValidationPreset } from '@univerjs/preset-sheets-data-validation'
import UniverPresetSheetsDataValidationEnUS from '@univerjs/preset-sheets-data-validation/locales/en-US'
import '@univerjs/preset-sheets-data-validation/lib/index.css'
import { UniverSheetsDrawingPreset } from '@univerjs/preset-sheets-drawing'
import '@univerjs/preset-sheets-drawing/lib/index.css'
import { UniverSheetsFindReplacePreset } from '@univerjs/preset-sheets-find-replace'
import UniverPresetSheetsFindReplaceEnUS from '@univerjs/preset-sheets-find-replace/locales/en-US'
import '@univerjs/preset-sheets-find-replace/lib/index.css'
import { UniverSheetsFilterPreset } from '@univerjs/preset-sheets-filter'
import UniverPresetSheetsFilterEnUS from '@univerjs/preset-sheets-filter/locales/en-US'
import '@univerjs/preset-sheets-filter/lib/index.css'
import { UniverSheetsNotePreset } from '@univerjs/preset-sheets-note'
import UniverPresetSheetsNoteEnUS from '@univerjs/preset-sheets-note/locales/en-US'
import '@univerjs/preset-sheets-note/lib/index.css'
import { UniverSheetsSortPreset } from '@univerjs/preset-sheets-sort'
import UniverPresetSheetsSortEnUS from '@univerjs/preset-sheets-sort/locales/en-US'
import '@univerjs/preset-sheets-sort/lib/index.css'
import { UniverSheetsTablePreset, UniverSheetsTableUIPlugin } from '@univerjs/preset-sheets-table'
import UniverPresetSheetsTableEnUS from '@univerjs/preset-sheets-table/locales/en-US'
import '@univerjs/preset-sheets-table/lib/index.css'
import { greenTheme } from '@univerjs/themes'
import { createUniver } from './create-univer'
import { planFileTableRegistrations } from './file-tables'
import {
  createTableDefaultRange,
  selectedTableEcho,
  selectedTableEquals,
  type SelectedTableRibbon,
  type TableDesignContext,
} from './table-design-actions'

import {
} from '@chaoffice/agent-core'
import {
  type AiSettingsV2,
} from '@chaoffice/ai-provider/browser'
import {
  copyTargetBounds,
  filteredCopySourceRows,
  matchableCellText,
  replaceOccurrences,
  type WorkbookOperation,
} from '@chaoffice/xlsx-gateway/domain/workbook-dsl'
import { offsetFormulaRefs } from '@chaoffice/xlsx-gateway/domain/formula-shift'
import { computeSortedRowOrder } from '@chaoffice/xlsx-gateway/domain/sort-range'
import {
  columnIndex,
  columnLabel,
  formatAddress,
  parseAddress,
  parseRange,
  rangeCellCount,
} from '@chaoffice/xlsx-gateway/domain/cell-address'
import { aggregateWorkbookRange } from './ai/aggregate-range'
import { collectCellFormulaTexts, quadraticFormulaError } from './formula-cost'
import {
  applyChartStateEdit,
  chartSupportsDataLabels,
  chartSupportsSeriesReplace,
  withDefaultBarLabels,
  type CellBounds,
} from '@chaoffice/xlsx-gateway/domain/chart-visual'
import { InMemoryWorkbookAdapter } from '@chaoffice/xlsx-gateway/domain/in-memory-workbook'
import { cfRuleUnsaveableReason, iconSetSaveable } from '@chaoffice/xlsx-gateway/gateway/xlsx-cf'
import type { SheetRedactionState } from '@chaoffice/xlsx-gateway/gateway/xlsx-redaction'
import { statesOnScreen } from './redact-marks-shift'
import { installLazyFindBridge } from './lazy-find'
import { startFullLoad, startProgressiveFullLoad } from './full-load'
import {
  autoFullLoadsAtOpen,
  opensInFormulaMode,
  progressiveFullLoadMode,
  workbookCellCounts,
} from './load-budget'
import { installReplaceAutoSearch } from './replace-autosearch'
import { SpellingDialog } from './SpellingDialog'
import { spellcheckEnabled, storeSpellcheckEnabled } from './spellcheck-pref'
import {
  installCrossHighlight,
  loadCrossHighlightPreference,
  storeCrossHighlightPreference,
  type CrossHighlightHandle,
} from './cross-highlight'
import { installOutlineGutter, type OutlineGutterHandle } from './outline-gutter'
import {
  loadRowOutlines,
  outlineSummarySettings,
  showOutlineLevel,
  toggleOutlineGroup,
} from './outline-actions'
import { moveOutlineEntries, shiftOutlineEntries } from './outline-model'
import type { ApplyOutcome, ChangePlan } from '@chaoffice/xlsx-gateway/domain/workbook.types'
import {
  MAX_READ_RANGE_CELLS,
  type ActiveSheetInfo,
  type FrozenSelection,
  type SheetsSkillDeps,
} from './ai/tools'
import { scopeLabel, type AiChatMessage } from './ai/AiChatPanel'
import { parseSheetNavHref } from './ai/sheet-nav'
import {
  boundsToA1,
  clampBoundsToExtent,
  columnScopeHeaders,
  resolveScopeChip,
  type DataExtent,
} from './ai/selection-scope'
import { isSelectionDrag, type Point, type SelectionAskAnchor } from './ai/selection-ask'
import { createAiDocument } from './ai/create-document'
import { createWorkbookSkill } from './ai/workbook-skill'
import { findWorkbookCells, selectWorkbookRange } from './ai/workbook-search'
import { ImportProgressCard } from './ImportProgressCard'
import { useImportProgress } from './import-progress'
import {
  a1RangeToTarget,
  planTableRefresh,
} from '@chaoffice/xlsx-gateway/gateway/xlsx-connection-refresh'
import { traceWorkbookDependents, traceWorkbookPrecedents } from './ai/formula-audit'
import { mergeAttachedWorkbooks } from './merge-workbooks'
import { isSvgRef, resolveSvgDataUrl } from './ai/svg-bank'
import type {
  AttachmentMeta,
  WorkbookConnection as QueryConnection,
  ExternalLinkOps,
  ExternalLinkRow,
  MenuAction,
  RecoveryPromptPayload,
  WorkbookFile,
  WorkbookVisualObject,
} from '../shared/desktop-api'
import type { StructuralJournalOp } from './edit-journal'
import {
  AUTO_FILL_COMMAND,
  AUTO_FULL_LOAD_DELAY_MS,
  AXIS_ATTR_MUTATIONS,
  BLOCKED_COMMAND_PATTERN,
  CF_MUTATIONS,
  CF_RULE_COMMAND_PATTERN,
  CHAT_STORAGE_KEY,
  COPY_SHEET_COMMAND,
  DEFINED_NAME_MUTATIONS,
  DV_EDIT_COMMAND_PATTERN,
  DV_MUTATIONS,
  EMPTY_CHART_EDITS,
  FILTER_COMMAND_PATTERN,
  FILTER_MUTATIONS,
  initialSnapshot,
  MERGE_MUTATIONS,
  MOVE_RANGE_COMMAND,
  MOVE_ROWS_COMMAND,
  MOVE_ROWS_MUTATION,
  MOVE_RANGE_MUTATION,
  NOTE_MUTATIONS,
  pixelsToCharacterWidth,
  REMOVE_NUMFMT_MUTATION,
  REORDER_RANGE_MUTATION,
  ROW_COLUMN_MUTATIONS,
  SET_FROZEN_MUTATION,
  SET_NUMFMT_MUTATION,
  SET_RIGHT_TO_LEFT_MUTATION,
  TOGGLE_GRIDLINES_MUTATION,
  SET_ZOOM_OPERATION,
  SET_ZOOM_COMMAND,
  OPEN_FILTER_PANEL_OPERATION,
  SET_RANGE_VALUES_MUTATION,
  SET_RANGE_VALUES_COMMAND,
  SHEET_LIFECYCLE_MUTATIONS,
  SORT_COMMAND_PATTERN,
  STRUCTURAL_EDIT_COMMAND_PATTERN,
  STRUCTURE_LOCK_COMMANDS,
} from './app-constants'
import {
  fullLoadGate,
  largestRangeCells,
  rangeHasStreamedFormulas,
  reorderCommandRanges,
  reorderGate,
} from './reorder-gate'
import {
  getActiveSheetInfo as getActiveSheetInfoImpl,
  readCells as readCellsImpl,
  readFormats as readFormatsImpl,
  readSheetFeatures as readSheetFeaturesImpl,
  type WorkbookReadContext,
} from './ai/workbook-readers'
import { NO_REDACTIONS, sanitizeLabel, type RedactionIndex } from './ai/redact'
import { modelSaveAsName } from './file-naming'
import { redactionSessionFor } from './ai/redact-load'
import { RedactDialog } from './components/RedactDialog'
import { installRedactMenu, type SelectionRequest } from './redact-menu'
import { buildMark, restoreCellFill } from './redact-tint'
import {
  addMark,
  clearMark,
  hasPendingRedactionChange,
  indexFor,
  redactIntentFor,
  type MarkKey,
  type RedactDialogState,
} from './redact-actions'
import {
  getSourceRange as getSourceRangeImpl,
  handleCreatePivot as handleCreatePivotImpl,
  handleCreateSlicer as handleCreateSlicerImpl,
  handleEditPivotApply as handleEditPivotApplyImpl,
  handleRefreshPivot as handleRefreshPivotImpl,
  handleCreateTimeline as handleCreateTimelineImpl,
  handleRemoveSlicer as handleRemoveSlicerImpl,
  handleRemoveTimeline as handleRemoveTimelineImpl,
  handleSlicerSelectAll as handleSlicerSelectAllImpl,
  handleSlicerToggle as handleSlicerToggleImpl,
  handleTimelineRange as handleTimelineRangeImpl,
  isSelectionInPivot as isSelectionInPivotImpl,
  pivotEditInitial as pivotEditInitialImpl,
  pivotFieldMembers as pivotFieldMembersImpl,
  pivotFieldOptions as pivotFieldOptionsImpl,
  pivotSelectionKey as pivotSelectionKeyImpl,
  restoreSlicerPanels,
  type PivotActionContext,
  type PivotEditContext,
  type SlicerPickerState,
  type TimelinePickerState,
  refreshPivotTables as refreshPivotTablesImpl,
} from './pivot-actions'
import type { ChartRecommendations } from '@chaoffice/xlsx-gateway/domain/chart-recommend'
import {
  cellAtClientPoint,
  handleInsertChart as handleInsertChartImpl,
  handleInsertEquation as handleInsertEquationImpl,
  handleInsertIcon as handleInsertIconImpl,
  handleInsertPictureFile,
  handleInsertScreenshot,
  handleRecommendedCharts as handleRecommendedChartsImpl,
  insertAiChartVisual as insertAiChartVisualImpl,
  insertAiEchartVisual as insertAiEchartVisualImpl,
  insertAiImageVisual as insertAiImageVisualImpl,
  insertAiShapeVisual as insertAiShapeVisualImpl,
  type VisualActionContext,
  insertEchartVisual as insertEchartVisualImpl,
  insertPictureFromData as insertPictureFromDataImpl,
  applyAiShapeEdit as applyAiShapeEditImpl,
  buildAiChartEdit as buildAiChartEditImpl,
} from './visual-actions'
import {
  activeCellLabel as activeCellLabelImpl,
  consolidateDefaultReference as consolidateDefaultReferenceImpl,
  goToReference as goToReferenceImpl,
  handleApplyAdvancedFilter as handleApplyAdvancedFilterImpl,
  handleApplyFormula as handleApplyFormulaImpl,
  handleCreateConsolidate as handleCreateConsolidateImpl,
  handleCreateSubtotal as handleCreateSubtotalImpl,
  handleInsertSymbol as handleInsertSymbolImpl,
  listDefinedNames as listDefinedNamesImpl,
  type DataToolsContext,
} from './data-tools-actions'
import { installTsvClipboardFix } from './clipboard-tsv'
import { installFilteredCopyHook } from './filtered-copy'
import { installSortFormulaRefs } from './sort-formula-refs'
import { installFilterRangeOutlineSuppression } from './filter-range-outline'
import { createSheetTabActions } from './sheet-tab-actions'
import { installVeryHiddenSheetGuard } from './very-hidden-sheets'
import { installFormulaBarAutosize } from './formula-bar-autosize'
import { installFormulaBarSurface } from './formula-bar-surface'
import {
  createFunctionArgumentsHost,
  installFxButtonHook,
  installWorkbookPickRelay,
} from './function-arguments-runtime'
import {
  applyShowFormulasView,
  formulaViewSheets,
  installFormulaTextInterceptor,
  installFormulaViewInterceptor,
  indexedFormulaText,
} from './formula-view'
import { installCachedValueFallbackInterceptor } from './formula-cached-fallback'
import { readLiveFunctionInfos } from './function-catalog'
import { previewFormulaValue } from './formula-preview'
import { RangePickBar, type RangePickRequest } from './range-pick'
import { selectionRefText } from './range-pick-ref'
import { installSupportedFunctionProbe } from './function-registry-probe'
import { installCellFilenameFunction } from './cell-function'
import { installRightToLeftCommand, refreshSheetRender, sheetIsRightToLeft } from './sheet-rtl-view'
import { installFormulaLexerFix } from './formula-lexer-fix'
import { installErrorValueAlignment } from './error-value-align'
import { installFormulaNewlineDisplay } from './formula-newline-display'
import { installCfDisplayKeyCompare } from './cf-duplicate-key'
import { installCfFormulaFold } from './cf-formula-fold'
import { installSheetRenameFix } from './sheet-rename-fix'
import { installArrowCollapse } from './arrow-collapse-fix'
import {
  effectiveSheetProtection,
  fileSheetProtection,
  installSheetProtectionGuard,
  mergeSheetProtectionAllow,
  setProgressivePreviewEditable,
} from './sheet-protection'
import {
  hashSheetPassword,
  verifySheetPassword,
  type SheetPasswordHash,
} from '@chaoffice/xlsx-gateway/gateway/xlsx-protection-hash'
import type { SheetProtectionAllow } from '@chaoffice/xlsx-gateway/gateway/xlsx-protection'
import { installCtrlDragFill } from './ctrl-drag-fill'
import { installContextSubmenuReopenFix } from './context-submenu-reopen-fix'
import { installContextSubmenuSwitch } from './context-submenu-switch'
import { installMenuInputEnter } from './menu-input-enter'
import { installCellContextMenu } from './cell-context-menu'
import { installClipboardAnchorTile } from './clipboard-anchor-tile'
import { installSelectionWrapGuard } from './selection-wrap-fix'
import { sharedFormulaResolverFor } from './shared-formula-journal'
import { installCellClipAnchorFix } from './cell-clip-anchor-fix'
import { installBorderOverflowExclusionFix } from './border-overflow-exclusion'
import { installCfEmptySheetFastPath } from './cf-empty-fast-path'
import { installOtherFormulaAnchor } from './other-formula-anchor'
import { installMergeBorderFix } from './merge-border-fix'
import { installThickBorderFix } from './thick-border-fix'
import { installCenterContinuousRender } from './center-continuous'
import { installExcelFilterButton } from './filter-button-excel-style'
import {
  extendLargeFilterRange,
  filterModelFor,
  setLargeFilterCriteria,
  isLargeFilterSheet,
  largeFilterAction,
} from './large-filter'
import { resetLargeFilter } from './large-filter-state'
import { prepareLargeFilterPanel, streamedFilterTarget } from './LargeFilterPanel'
import { installForceStringMarkGate, installLongTextRender } from './long-text-render'
import { installAutofitWrapBudget } from './autofit-wrap-budget'
import { installAutofitLinePitch } from './autofit-line-pitch'
import {
  installHeaderUnhideDebounce,
  installRangeThemeVisibilityGate,
  installSparseRowGeometry,
} from './load-perf-patches'
import { installSparseSheetRender } from './sparse-sheet-render'
import { installCopyAnimationIdle } from './copy-animation-idle'
import { installNumberAsTextAlertSeverity } from './number-as-text-alert'
import { installFormulaStreamHold } from './formula-stream-hold'
import { installRichTextBidiFix } from './rich-text-bidi-fix'
import { installRtlTextDirectionFix } from './rtl-text-fix'
import { installRtlGridMirror } from './rtl-grid-mirror'
import { installGridlinePrecision } from './gridline-precision'
import { installExcelSelectionBorder } from './selection-border'
import { installDeferredVerticalThumb } from './vertical-thumb-scroll'
import { installVertAlignRender } from './vert-align-render'
import { installMultiRowAutofit } from './autofit-multi-row'
import { registerExcelJumpNav } from './excel-jump-nav'
import { registerEditorWordJump } from './editor-word-jump'

import {
  registerExcelShortcuts,
  SELECT_SHEET_END_ID,
  SELECT_SHEET_HOME_ID,
} from './excel-shortcuts'
import { InsertDeleteCellsDialog } from './InsertDeleteCellsDialog'
import { runCellsChoice } from './insert-delete-cells'
import type { CellsMode } from './insert-delete-cells'
import { installFormatPainter } from './format-painter'import { installCopyMaterialize } from './copy-materialize'
import {
  applyPasteSpecial,
  readPasteSpecialSource,
  type PasteSpecialOptions,
  type PasteSpecialSource,
} from './paste-special'
import { installStatusBarFileStats } from './statusbar-file-stats'
import { installStreamedColumnWidth } from './streamed-column-width'
import { applyUniverLocale, hideFromAiLocale, insertRowsBelowLocale, numberAsTextAlertLocale } from './univer-locales'
import { installRuleDetail } from './univer-rule-detail'
import { installActiveCellDataValidationChrome } from './data-validation-dropdown'
import { installInvalidDataMarkerSuppression } from './data-validation-marker'
import { installThreadedCommentAffordances, type ThreadHover } from './threaded-comment-marker'
import { threadPane, threadStore } from './threaded-comments'
import { ThreadHoverCard, ThreadedCommentsPane } from './ThreadedCommentsPane'
import { FindReplacePanel } from './FindReplacePanel'
import { NotePictureHoverCard, NotePicturesPane } from './NotePicturesPane'
import { installNotePopupCard, type NotePopupCard } from './note-hover-card'
import { collectNotePictures, type NotePicture, type PendingNotePicture } from './note-pictures'
import { handleRemoveNotePicture } from './note-picture-actions'
import { installFormulaNullResultFix } from './formula-null-result'
import { installDayFirstDateEntry } from './date-entry-runtime'
import { onNumberSeparatorsChange } from './number-separators'
import { installNumberSeparators } from './number-separators-runtime'
import { installLeadingSignFormula } from './leading-sign-formula-runtime'
import { installGraphemeDelete } from './delete-grapheme'
import { repaintCellText } from './display-repaint'
import { installNumberFormatFix } from './numfmt-fix'
import { installIfsEmptySetFix } from './ifs-empty-set'
import { installExcel365Aggregators } from './excel-365-aggregators'
import { installExcel365Functions } from './excel-365-functions'
import { installFormulaLocaleCoercion } from './formula-locale-coercion'
import { installCriteriaCompareCacheFix } from './criteria-compare-cache'
import { installRateFallback } from './rate-function'
import { installLookupArrayVectorFix } from './lookup-vector'
import {
  handleRibbonCommand as handleRibbonCommandImpl,
  listSheetVisuals,
  type RibbonCommandContext,
} from './ribbon-actions'
import {
  handleApplyHeaderFooter as handleApplyHeaderFooterImpl,
  handleExportPdf as handleExportPdfImpl,
  handlePageLayoutCommand as handlePageLayoutCommandImpl,
  openPrintPreviewHost,
  type PrintPreviewHost,
  type PageLayoutContext,
} from './page-layout-actions'
import { IRenderManagerService as PageLayoutRenderManager } from '@univerjs/engine-render'
import { assemblePrintHtml, PrintError } from './print-html'
import type { PageLayoutResult } from './PageLayoutView'
import { usePageLayout } from './use-page-layout'
import {
  csvNeutralizeFormulasEnabled,
  handleExportCsv as handleExportCsvImpl,
  type CsvExportContext,
} from './csv-export'
import { resolveEffectivePageSetup } from './print-settings'
import {
  effectivePageBreaks,
  installPageBreakPreview,
  installPrintAreaMarker,
  type PrintAreaBounds,
} from './page-break-preview'
import { mapProtectedRanges } from './protected-ranges'
import { handleSave as handleSaveImpl, type SaveContext, type SaveOutcome } from './save-actions'
import {
  applyChartEdit as applyChartEditImpl,
  applyShapeEdit as applyShapeEditImpl,
  flushPendingChartDataSync,
  queueChartDataSync as queueChartDataSyncImpl,
  queueChartRefResync,
  readChartVector as readChartVectorImpl,
  type VisualSyncContext,
} from './visual-edit-sync'
import { formulaResultSyncBounds } from './chart-sync-pending'
import {
  frameChangeEdit,
  handleVisualCommand,
  liveVisual,
  visualFrameInfo,
  type VisualArrangeContext,
  type VisualDialogKind,
} from './visual-arrange-actions'
import { VisualDialog, type SizeDialogResult } from './VisualDialogs'

import {
  cellImageAddAt,
  createEditJournal,
  fileCellImageAt,
  isSheetRemoved,
  hyperlinkEditAt,
  journalHasEdits,
  journalSize,
  recordCfChange,
  recordPageSetup,
  recordDefinedNamesChange,
  recordDvChange,
  recordNoteChange,
  recordProtectedRangesChange,
  recordFilterChange,
  recordRemoveNumfmt,
  recordSetNumfmt,
  recordSetRangeValues,
  recordSheetHidden,
  recordSheetTabColor,
  recordSheetDuplicate,
  recordSheetInsert,
  recordSheetOrderChange,
  recordSheetRemove,
  recordSheetRename,
  recordStructuralOp,
  shiftVisualForStructuralOp,
  restoreJournalCells,
  type PageSetupJournalState,
  removeTableAdd,
  recordSheetProtection,
  removeBulkConstantFill,
  recordBulkConstantFill,
  journalCellContentAt,
  recordSparklineAdd,
} from './edit-journal'
import { shiftPinnedCells } from './formula-closure'
import { getLang, t } from './i18n/locale'
import { planStillMatches } from './lazy-plan'
import { lastSurvivingScreenLine, netAxisDelta, screenToFile } from './view-transform'
import { selectionFormatEquals, toSelectionFormat, type SelectionFormat } from './selection-format'
import { ExcelShell, type SelectedShapeRibbon } from './ExcelShell'
import { RecoveryDialog } from './RecoveryDialog'
import { EncryptedWorkbookPasswordDialog } from './EncryptedWorkbookPasswordDialog'
import { ChangeWorkbookPasswordDialog } from './ChangeWorkbookPasswordDialog'
import { ToastHost } from './toast'
import { showToast } from './toast-bus'
import { AdvancedFilterDialog, type AdvancedFilterColumn } from './AdvancedFilterDialog'
import { EquationDialog } from './EquationDialog'
import { IconsDialog } from './IconsDialog'
import { RecommendedChartsDialog } from './RecommendedChartsDialog'
import { installPictureTransfer } from './picture-paste'
import { installCellImageClear } from './cell-image-clear'
import { installCellImageEditGuard, installCellImagePreview } from './cell-image-preview'
import { installWheelZoomSteps } from './wheel-zoom'
import { ScreenshotDialog } from './ScreenshotDialog'
import { SymbolDialog } from './SymbolDialog'
import {
  calculateNow,
  calculateSheet,
  resetCalculationMode,
  setManualCalculation,
} from './calc-options'
import { applyFillSeries, fillSeriesContext } from './fill-series-apply'
import { solveGoalSeek } from './goal-seek'
import { applyDataTable } from './data-table'
import {
  awaitFormulaValues,
  clearVerifiedFormulaValues,
  formulaTargetsFromOps,
  rememberFormulaValue,
} from './formula-values'
import { SlicerFieldPicker, SlicerPanels, type SlicerUiState } from './SlicerPanel'
import { WatchWindowPanel, watchKey, type WatchCell, type WatchRowValue } from './WatchWindowPanel'
import { ExternalLinksPanel } from './ExternalLinksPanel'
import { breakExternalLinkFlow, updateExternalLinksFlow } from './external-links-flow'
import { externalFileTarget } from './external-link-target'
import { applyExternalLinkValues, journalExternalLinkLiterals } from './univer-sync'
import { TimelineFieldPicker, TimelinePanels, type TimelineUiState } from './TimelinePanel'
import type { DefinedNameAction, DefinedNameRow } from './NameManagerDialog'
import { workbookMediaDataUrl } from './workbook-media'
import {
  anchorResized,
  anchorRotatedTo,
  clearVisualSelection,
  convertibleType,
  getChartElementSelection,
  installWorkbookVisuals,
  isVisualDragActive,
  setChartDialogListener,
  setVisualCommandListener,
  setVisualSelectionListener,
  subscribeChartElementSelection,
  visualFrameSizePx,
  type ChartDialogKind,
  type ChartEditData,
  type ChartVectorRead,
  type ShapeEditChanges,
  isEditableShape,
} from './WorkbookVisuals'
import { isEditableFileVisual, isEditableImage } from './visual-editable'
import { ChartFormatPane, SelectDataDialog } from './ChartPanels'
import { handleSheetsControl, type ControlRequest } from './control'

// Source sheet id of an in-flight copy-sheet command; the next insert-sheet
// mutation is that copy and must journal as a duplicate, not a blank add.
let pendingCopySource: string | undefined

/// Plain text of a rich-text cell: neither the raw model nor the view model
/// materializes a v for those — the text lives in the p document. The
/// document-terminating \r\n is stripped (it would break wholeCell matches)
/// and in-document paragraph breaks (\r) become \n, matching extractRichText
/// and the text users actually type.
/// Interceptors run on every cell read (each frame per visible cell, plus
/// every streamed chunk), and numfmt's date/time parser is slow on long
/// strings, so classify each distinct string once. No date, time or number
/// literal is longer than 64 characters.
const dateTextKinds = new Map<string, 'date-like' | 'text'>()
function dateTextKind(value: string): 'date-like' | 'text' {
  if (value.length > 64) return 'text'
  const cached = dateTextKinds.get(value)
  if (cached) return cached
  let kind: 'date-like' | 'text' = 'text'
  if (isNumericIdentifierText(value)) kind = 'date-like'
  else if (!isRealNum(value)) {
    const parsed = getNumfmtParseValueFilter(value)
    if (parsed?.z && /[ymdhs]/i.test(parsed.z)) kind = 'date-like'
  }
  if (dateTextKinds.size >= 50_000) dateTextKinds.clear()
  dateTextKinds.set(value, kind)
  return kind
}

export function App({
  queuedWorkbookAtBoot = false,
}: {
  queuedWorkbookAtBoot?: boolean
}): React.JSX.Element {
  const adapterRef = useRef(new InMemoryWorkbookAdapter(initialSnapshot))
  const univerRef = useRef<UniverRuntime | null>(null)
  const lazyWorkbookRef = useRef<LazyWorkbookState | null>(null)
  /**
   * The cells the reader withheld from the model, read once per open (see the
   * `readWorkbookRedactions` call in openLazyWorkbook). A ref rather than
   * state: the readers ask about it per cell and nothing renders from it, and
   * the marks the user adds later replace it through the same ref.
   */
  const redactionIndexRef = useRef<RedactionIndex | null>(null)
  /**
   * The same marks, in the shape the save takes (keyed by sheet name, as the
   * package part is). Held here so a save can carry them even when nothing
   * else in the journal is dirty — a workbook whose only pending change is a
   * newly withheld cell is still a workbook that must be saved.
   */
  const redactionStatesRef = useRef<readonly SheetRedactionState[]>([])
  /**
   * What the part held when this workbook was opened. A mark added or cleared
   * since then is a pending change the edit journal never sees, and the save
   * ticks below decide whether there is anything to write from that journal
   * alone — so without this a workbook whose only edit is a withheld cell
   * would never autosave, and closing the tab would drop the mark silently.
   */
  const loadedRedactionStatesRef = useRef<readonly SheetRedactionState[] | null>(null)
  /**
   * The pending "what does this stand for?" question, or null when no dialog
   * is open. State, not a ref: the dialog renders from it.
   */
  const [redactDialog, setRedactDialog] = useState<RedactDialogState | null>(null)
  /**
   * True when the reader's marks differ from what the file was opened with.
   *
   * Compares the two shapes as text: the marks are a handful of rectangles, and
   * a stable serialization is both simpler and stricter than a field-by-field
   * walk — a mark that moved by one row is a change, and both sides serialize
   * in the same order, so the comparison is exact.
   */
  function redactionsPendingSave(): boolean {
    const loaded = loadedRedactionStatesRef.current
    return loaded !== null && hasPendingRedactionChange(redactionStatesRef.current, loaded)
  }
  /// Univer undo/redo stack occupancy (subscribed at mount): drives the QAT button gray states
  const [univerHist, setUniverHist] = useState({ canUndo: false, canRedo: false })
  /// Set once Univer boots; mounts the app's Excel-style Find & Replace panel.
  const [findReplaceService] = useState<IFindReplaceService | null>(null)
  const [threadHover, setThreadHover] = useState<ThreadHover | null>(null)
  /// The note popup that is up and carries a picture (see note-hover-card.ts).
  const [notePopupCard, setNotePopupCard] = useState<NotePopupCard | null>(null)
  const getRuntime = useCallback(() => univerRef.current, [])
  /// True while Univer's in-cell editor is open (AutoSave must not save-reload then).
  const editingCellRef = useRef(false)
  const visualDisposablesRef = useRef<{ dispose(): void }[]>([])
  const traceArrowsRef = useRef<{ disposables: { dispose(): void }[]; nextId: number }>({
    disposables: [],
    nextId: 0,
  })
  /// Page Break Preview overlay layers per sheet; the sheet-id set drives the
  /// ribbon echo, the ref owns the float DOM disposables.
  const [pageBreakPreviewSheets, setPageBreakPreviewSheets] = useState<ReadonlySet<string>>(
    new Set(),
  )
  const [printHost, setPrintHost] = useState<PrintPreviewHost | null>(null)
  const pageBreakLayersRef = useRef<Map<string, { dispose(): void }[]>>(new Map())
  const pageBreakIdRef = useRef(0)
  /// Normal-view print-area markers per sheet (dashed boundaries); separate
  /// from the preview overlay so both can coexist and refresh on their own.
  const printAreaLayersRef = useRef<Map<string, { dispose(): void }[]>>(new Map())
  const printAreaIdRef = useRef(0)
  /// App-level setting, Excel-style: not stored in the file, kept across
  /// workbook switches.
  const [formulaBarVisible, setFormulaBarVisible] = useState(true)
  /// Cross-highlight ("reading mode") of the active row/column, persisted in
  /// localStorage like the auto-save flag; off until the user opts in.
  const [crossHighlightVisible, setCrossHighlightVisible] = useState(loadCrossHighlightPreference)
  /// Spelling preference (Review ▸ Proofing / F7), docs' spellcheck-pref shape:
  /// localStorage-backed, default on. Session Ignore-All words ride along and
  /// live for the app session — docs scopes them to the open document, sheets
  /// keeps one renderer session, the white-list is harmless across files.
  const [spellcheckOn, setSpellcheckOn] = useState(spellcheckEnabled)
  const [spellDialogOpen, setSpellDialogOpen] = useState(false)
  const spellSessionIgnoredRef = useRef<Set<string>>(new Set())
  const crossHighlightRef = useRef<CrossHighlightHandle | null>(null)
  const outlineGutterRef = useRef<OutlineGutterHandle | null>(null)
  const visualInstallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sparklineDisposablesRef = useRef<{ dispose(): void }[]>([])
  const sparklineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const visualViewportKeyRef = useRef('')
  const demoVisualDisposablesRef = useRef<{ dispose(): void }[]>([])
  const demoVisualInstallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [preview, setPreview] = useState<ChangePlan | null>(null)
  const [_revision, setRevision] = useState(0)
  const [workbookFile, setWorkbookFile] = useState<WorkbookFile | null>(null)
  /// The workbook's refreshable data connections (web queries for now).
  const [queryConnections, setQueryConnections] = useState<QueryConnection[]>([])
  const [pendingEdits, setPendingEdits] = useState(0)
  /// The note-picture lookup reads the file through a ref: the hover-card
  /// install lives once per runtime while the file changes across loads.
  const workbookFileRef = useRef<WorkbookFile | null>(null)
  useEffect(() => {
    workbookFileRef.current = workbookFile
  }, [workbookFile])
  // The card follows the note it belongs to: a file reload that drops the
  // picture (or drops the note) takes the card with it.
  useEffect(() => {
    setNotePopupCard((card) => {
      if (!card) return null
      const fresh = notePictureAt(card.sheetId, card.row, card.column)
      return fresh ? { ...card, picture: fresh } : null
    })
  }, [workbookFile, pendingEdits])
  /// Whether any cell in the workbook has content — the ribbon's one-click AI
  /// action buttons are greyed out on a fully empty sheet.
  const [sheetHasContent, setSheetHasContent] = useState(false)
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null)
  const recomputeSheetContent = useCallback(() => {
    setSheetHasContent(() => {
      // A file opened from disk always counts as having content.
      if (lazyWorkbookRef.current) return true
      const workbook = univerRef.current?.univerAPI.getActiveWorkbook()
      if (!workbook) return false
      const snapshot = workbook.getSnapshot()
      for (const sheet of Object.values(snapshot.sheets ?? {})) {
        for (const row of Object.values(sheet.cellData ?? {})) {
          for (const cell of Object.values(row ?? {}) as (ICellData | null | undefined)[]) {
            if (!cell) continue
            if (cell.f || cell.p) return true
            if (cell.v !== undefined && cell.v !== null && String(cell.v) !== '') return true
          }
        }
      }
      return false
    })
  }, [])
  // Open/close of a real file swaps the whole data source; re-evaluate then too.
  useEffect(() => {
    recomputeSheetContent()
  }, [workbookFile, recomputeSheetContent])
  // The close guard lives in the main process; keep it fed with the badge count.
  useEffect(() => {
    window.desktopApi?.notifyPendingEdits?.(pendingEdits)
  }, [pendingEdits])
  const [autoSave, setAutoSave] = useAutoSavePref('ai-sheets-auto-save', window.desktopApi)
  // Ref mirror for callbacks captured when an AI run starts
  const autoSaveRef = useRef(autoSave)
  autoSaveRef.current = autoSave
  const saveGateRef = useRef(createSaveGate())
  // AutoSave tick (docs/slides parity): every 30 s and on window blur, flush
  // pending edits of the open workbook. The journal is read at tick time so
  // the interval stays stable; demo mode has no backing file and is skipped.
  useEffect(() => {
    if (!autoSave) return
    const tick = () => {
      const state = lazyWorkbookRef.current
      if (!state) return
      // Never while the in-cell editor is open (saving reloads the workbook
      // and would wipe the edit), never for converted .xls imports whose
      // first save opens a Save As dialog, and never for CSV sessions —
      // AutoSave would silently flatten the user's file.
      if (
        !state ||
        !shouldRunSaveTick({
          saveInFlight: saveGateRef.current.busy,
          hasWorkbook: true,
          journalEmpty: journalSize(state.editJournal) === 0,
          redactionsPendingSave: redactionsPendingSave(),
          editingCell: editingCellRef.current,
          // 本地「新建延迟落盘+隐藏草稿」共识：needsSaveAs 一律不走静默 AutoSave（隐藏草稿走延迟落盘链）
          needsSaveAsNotUnsavedNew: Boolean(state.file.needsSaveAs),
          isCsv: state.file.csvPath !== undefined,
          kind: 'save',
          restoredFromRecovery: false,
          automaticRecoveryDisabled: false,
        })
      )
        return
      void handleSaveRef.current('save', true, undefined, undefined, 'keep')
    }
    const id = window.setInterval(tick, 30_000)
    window.addEventListener('blur', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('blur', tick)
    }
  }, [autoSave])

  // Crash-recovery copy: independent of the AutoSave pill — a dirty
  // workbook gets a real .xlsx copy under userData every 30 s, so a force-quit or a
  // renderer crash no longer costs everything since the last manual save. A normal
  // save removes the copy; reopening a file whose copy is newer offers Restore.
  useEffect(() => {
    const tick = () => {
      const state = lazyWorkbookRef.current
      if (!state) return
      // The in-cell editor's pending text is not in the journal yet, a
      // converted import has no original file to recover into, and a restored
      // recovery session is backed by the recovery copy itself. A shell-created
      // blank draft (needsSaveAs) recovers like any opened file: its hidden
      // temp backing path is throwaway, the copy is what survives a crash.
      if (
        !state ||
        !shouldRunSaveTick({
          saveInFlight: saveGateRef.current.busy,
          hasWorkbook: true,
          journalEmpty: journalSize(state.editJournal) === 0,
          redactionsPendingSave: redactionsPendingSave(),
          editingCell: editingCellRef.current,
          // 本地共识：blankDraft（隐藏草稿新建簿）像已打开文件一样参与崩溃恢复，仅转换导入类 needsSaveAs 跳过
          needsSaveAsNotUnsavedNew: Boolean(state.file.needsSaveAs) && !state.file.blankDraft,
          isCsv: state.file.csvPath !== undefined,
          kind: 'recovery',
          restoredFromRecovery: state.file.restoredFromRecovery === true,
          automaticRecoveryDisabled: state.file.automaticRecoveryDisabled === true,
        })
      )
        return
      void handleSaveRef.current('recovery')
    }
    const id = window.setInterval(tick, 30_000)
    return () => window.clearInterval(id)
  }, [])
  const [recoveryPrompt, setRecoveryPrompt] = useState<RecoveryPromptPayload | null>(null)
  useEffect(
    () => window.desktopApi?.onRecoveryPrompt?.((prompt) => setRecoveryPrompt(prompt)) ?? undefined,
    [],
  )
  /// Streaming-mode filter gate: the filter panel builds
  /// value counts from whatever happens to be loaded and the apply command is
  /// cancelled, so instead of a silent no-op the user gets an explicit offer
  /// to fully load the workbook first.
  const [fullLoadPrompt, setFullLoadPrompt] = useState<'ask' | 'tooLarge' | null>(null)
  const [encryptedPasswordPrompt, setEncryptedPasswordPrompt] = useState<{
    readonly error: string | null
    readonly resolve: (password: string | null) => void
  } | null>(null)
  const requestEncryptedWorkbookPassword = (error: string | null): Promise<string | null> =>
    new Promise((resolve) => setEncryptedPasswordPrompt({ error, resolve }))
  const answerEncryptedWorkbookPassword = (password: string | null): void => {
    const prompt = encryptedPasswordPrompt
    setEncryptedPasswordPrompt(null)
    prompt?.resolve(password)
  }
  const [changeWorkbookPasswordOpen, setChangeWorkbookPasswordOpen] = useState(false)
  const [message, setMessage] = useState(t('appReadyInitial'))
  const [cellMode, setCellMode] = useState<CellMode>('ready')
  const sheetTabActions = useMemo(
    () => createSheetTabActions({ univerRef, lazyWorkbookRef, notify: setMessage }),
    [],
  )
  /// how far a delimited import (a .csv/.tsv opened as a workbook) is; null
  /// when no import is running
  const importProgress = useImportProgress()
  const [openingWorkbook, setOpeningWorkbook] = useState(
    () =>
      queuedWorkbookAtBoot ||
      new URLSearchParams(window.location.search).get('openingWorkbook') === '1',
  )
  const [emptyCsvNotice, setEmptyCsvNotice] = useState(false)
  const [progressivePreview, setProgressivePreview] = useState<
    'appReadOnlyIndexing' | 'appReadOnlyMetadataFailed' | null
  >(null)
  const previewLock = useRef<string | null>(null)
  const lastPreviewToast = useRef(0)
  const installingFileSkeleton = useRef(false)
  /// Zoom of the active sheet in percent, echoed by the status-bar slider.
  const [zoomPercent, setZoomPercent] = useState(100)
  const [selectionFormat, setSelectionFormat] = useState<SelectionFormat | null>(null)
  /// A1 label of the active cell, echoed live by the Name Box. Updated from
  /// the same SelectionChanged refresh that keeps selectionFormat current.
  const [activeCellA1, setActiveCellA1] = useState('')
  /// The multi-cell selection the AI composer shows as its scope chip, or null.
  /// A resting single-cell selection carries no intent, so it gets no chip —
  /// only a range the user deliberately dragged or shift-selected does.
  const [aiScope, setAiScope] = useState<FrozenSelection | null>(null)
  const [aiSelectionAskAnchor, setAiSelectionAskAnchor] = useState<SelectionAskAnchor | null>(null)
  const selectionDragRef = useRef<{
    start: Point
    initialRangeKey: string | null
    dragged: boolean
    selectionChanged: boolean
  } | null>(null)
  /// The user clicked × on the scope chip: this run targets the sheet at large.
  /// Re-arms on the next selection change, so a fresh drag means a fresh scope.
  const [aiScopeDismissed, setAiScopeDismissed] = useState(false)
  /// Selection scope of the run in flight. undefined = no run owns a scope
  /// (report the live selection); null = the user dropped it. The ref is what
  /// the skill's getActiveSheetInfo reads mid-run; the state is what the chip
  /// renders from, so both are written together by setAiRunScope.
  const aiRunScopeRef = useRef<FrozenSelection | null | undefined>(undefined)
  const [aiRunScope, setAiRunScopeState] = useState<FrozenSelection | null | undefined>(undefined)
  /// `sheetId!A1` of the scope currently on the chip; the refresh compares
  /// against it so an unchanged selection never resets the dismissed flag.
  const aiScopeKeyRef = useRef<string | null>(null)
  /// Non-null while the Advanced Filter dialog is open: the column choices
  /// sampled from the active filter range's header row.
  const [advancedFilterColumns, setAdvancedFilterColumns] = useState<
    readonly AdvancedFilterColumn[] | null
  >(null)
  /// Active collapsed range-pick session (Insert Function arguments and the
  /// reference fields of Consolidate / Goal Seek / Cond Stats / Allow Edit
  /// Ranges). The owning dialog hides itself; this bar mirrors the grid
  /// selection as reference text until confirmed or cancelled.
  const [rangePick, setRangePick] = useState<{
    key: number
    label: string
    formula: boolean
    singleCell: boolean
    startSheetName: string
    value: string
    resolve: (value: string | null) => void
  } | null>(null)
  const rangePickSeqRef = useRef(0)
  const pickRange = useCallback((request: RangePickRequest): Promise<string | null> => {
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    const key = (rangePickSeqRef.current += 1)
    const initial = request.initial ?? ''
    return new Promise((resolve) => {
      setRangePick({
        key,
        label: request.label,
        formula: request.formula ?? false,
        singleCell: request.singleCell ?? false,
        startSheetName: worksheet?.getSheetName() ?? '',
        value: initial,
        resolve,
      })
    })
  }, [])
  const finishRangePick = (value: string | null): void => {
    const session = rangePick
    if (!session) return
    const trimmed = value === null ? null : value.trim()
    session.resolve(trimmed !== null && trimmed !== '' ? trimmed : null)
    setRangePick(null)
  }
  useEffect(() => {
    if (!rangePick) return
    const runtime = univerRef.current
    if (!runtime) return
    // Live mirror: every grid selection change (drag, header click, ctrl-add,
    // sheet tab switch) rewrites the bar's reference text. A `lastDerived`
    // guard keeps manual edits in the bar's input: a new selection overwrites
    // them, an unchanged selection never does.
    let lastDerived: string | null = null
    const mirrorSelection = (): void => {
      const worksheet = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet() ?? null
      const text = selectionRefText(worksheet, {
        formula: rangePick.formula,
        singleCell: rangePick.singleCell,
        startSheetName: rangePick.startSheetName,
      })
      if (text !== null && text !== lastDerived) {
        lastDerived = text
        setRangePick((session) => (session === null ? session : { ...session, value: text }))
      }
    }
    const disposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.SelectionChanged,
      mirrorSelection,
    )
    // Belt and braces: an earlier subscriber on the same rxjs subject can
    // throw and starve later listeners of the event, so a slow poll keeps the
    // bar truthful even when the event path goes silent.
    const poll = window.setInterval(mirrorSelection, 300)
    return () => {
      disposable.dispose()
      window.clearInterval(poll)
    }
    // One subscription per session — value updates must not resubscribe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangePick?.key])
  /// True while the Insert → Symbol dialog is open.
  const [symbolDialogOpen, setSymbolDialogOpen] = useState(false)
  const [screenshotDialogOpen, setScreenshotDialogOpen] = useState(false)
  const [iconsDialogOpen, setIconsDialogOpen] = useState(false)
  const [equationDialogOpen, setEquationDialogOpen] = useState(false)
  const [recommendedCharts, setRecommendedCharts] = useState<ChartRecommendations | null>(null)
  const [chartDesignerOpen, setChartDesignerOpen] = useState(false)
  const [chartDesignerEdit, setChartDesignerEdit] = useState<{
    visualId: string
    code?: string
    title?: string
    groupId: string
  } | null>(null)
  // 双击 echart visual → 回显编辑
  useEffect(() => {
    const onEditVisual = (ev: Event) => {
      const detail = (ev as CustomEvent).detail as { visualId: string } | null
      if (!detail) return
      const state = lazyWorkbookRef.current
      if (!state) return
      const target = [...state.file.visuals, ...state.editJournal.visualAdds].find(
        (v) => v.id === detail.visualId,
      )
      if (!target || target.kind !== 'image' || !target.echartMeta) return
      setChartDesignerEdit({
        visualId: target.id,
        ...(target.echartMeta.code ? { code: target.echartMeta.code } : {}),
        ...(target.name ? { title: target.name.replace(/ \(ECharts\)$/, '') } : {}),
        groupId: target.echartMeta.groupId,
      })
      setChartDesignerOpen(true)
    }
    window.addEventListener('chartkit-edit-echart-visual', onEditVisual)
    return () => window.removeEventListener('chartkit-edit-echart-visual', onEditVisual)
  }, [])
  /// The focused floating visual (chart/shape/image); charts surface a
  /// contextual Chart Design ribbon tab while selected.
  const [selectedVisual, setSelectedVisual] = useState<WorkbookVisualObject | null>(null)
  const [visualDialog, setVisualDialog] = useState<{
    kind: VisualDialogKind
    visualId: string
  } | null>(null)
  /// Data URL of the cell picture opened in the full-size viewer, if any.
  const [viewImage, setViewImage] = useState<string | null>(null)
  const visualCommandRef = useRef<(command: string, visualId: string) => void>(() => undefined)
  const [selectedTable, setSelectedTable] = useState<SelectedTableRibbon | null>(null)
  const [tableCreatedSeq, setTableCreatedSeq] = useState(0)
  /// Chart panels (Select Data dialog / format task pane), opened from the
  /// ribbon or the chart context menu, keyed like chart edits.
  const [chartDialog, setChartDialog] = useState<{ kind: ChartDialogKind; editKey: string } | null>(
    null,
  )
  const chartElement = useSyncExternalStore(
    subscribeChartElementSelection,
    getChartElementSelection,
  )
  /// Bumped on every visual/chart edit: journal edits merge in place, so the
  /// journal size (pendingEdits) alone misses same-target re-edits and the
  /// ribbon echo would go stale.
  const [, setVisualEditTick] = useState(0)
  /// In-session slicers (persisted on save through the gateway's slicer
  /// parts; restored from the file after each open — see restoreSlicerPanels).
  const [slicers, setSlicers] = useState<readonly SlicerUiState[]>([])
  const [watchOpen, setWatchOpen] = useState(false)
  const [splitActive, setSplitActive] = useState(false)
  // View ▸ Page Layout: the active sheet as printed pages over the grid
  const [pageLayoutView, setPageLayoutView] = useState(false)
  const [showRuler, setShowRuler] = useState(true)
  // Page Layout follows the sheet: a change to cells, rows or page setup lays
  // the pages out again, and the selection is outlined where it prints
  const {
    result: pageLayoutResult,
    setResult: setPageLayoutResult,
    activeCell: pageLayoutActiveCell,
    setActiveCell: setPageLayoutActiveCell,
  } = usePageLayout({
    active: pageLayoutView,
    getRuntime: () => univerRef.current,
    sheetId: activeSheetId,
    journalSize: pendingEdits,
    build: buildPageLayout,
  })
  const splitRef = useRef<SplitController | null>(null)
  const [linksOpen, setLinksOpen] = useState(false)
  const [linkStatuses, setLinkStatuses] = useState<ExternalLinkRow[]>([])
  const [linksBusy, setLinksBusy] = useState(false)
  const [linksNotice, setLinksNotice] = useState<'unsaved' | null>(null)
  // Load the workbook's links when the panel opens: the listing carries
  // identity fields only and never probes the sources on disk, so it is cheap
  // and reachability stays unknown (the panel's "—") until Update answers it.
  useEffect(() => {
    if (!linksOpen) return
    const file = lazyWorkbookRef.current?.file
    if (file === undefined || file.needsSaveAs) {
      // a never-saved workbook has no file for the sidecar to list
      setLinkStatuses([])
      setLinksNotice('unsaved')
      return
    }
    setLinksNotice(null)
    let cancelled = false
    void (async () => {
      try {
        const result = await window.desktopApi.listExternalLinks({ sessionId: file.sessionId })
        if (!cancelled) setLinkStatuses(result.links)
      } catch {
        // an unreadable workbook keeps the panel empty instead of throwing
        if (!cancelled) setLinkStatuses([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [linksOpen])
  /// Re-reads the panel's rows from the session that is open *now*: a save
  /// reopens the workbook, so the session id captured before it is gone.
  function refreshLinkStatuses(): void {
    const sessionId = lazyWorkbookRef.current?.file.sessionId
    if (sessionId === undefined) {
      setLinkStatuses([])
      return
    }
    void window.desktopApi
      .listExternalLinks({ sessionId })
      .then((fresh) => {
        setLinksNotice(null)
        setLinkStatuses(fresh.links)
      })
      .catch(() => setLinkStatuses([]))
  }
  /// External-link breaks/retargets the links panel queued for the next save;
  /// cleared once the save settles (see saveContext).
  const pendingExternalLinkOpsRef = useRef<ExternalLinkOps | null>(null)
  const [watchCells, setWatchCells] = useState<readonly WatchCell[]>([])
  const [calcManual, setCalcManual] = useState(false)
  /// Non-null while the "Insert Slicer" field picker is open.
  const [slicerPicker, setSlicerPicker] = useState<SlicerPickerState | null>(null)
  /// In-session timelines (session-only: timeline parts are not persisted yet).
  const [timelines, setTimelines] = useState<readonly TimelineUiState[]>([])
  /// Non-null while the "Insert Timeline" field picker is open.
  const [timelinePicker, setTimelinePicker] = useState<TimelinePickerState | null>(null)
  /// True while slicer panels changed since the last restore (open) and the
  /// next save should persist the slicers as OOXML parts. Timelines are
  /// session-only, so they never contribute here.
  const slicersDirtyRef = useRef(false)
  /// File-restored controls deleted this session: their parts and references
  /// are removed on save (nothing else may ever be listed here).
  const removedSlicerPartsRef = useRef<{ partPath: string; cachePath: string }[]>([])
  const menuActionRef = useRef<(action: MenuAction) => void>(() => {})
  /// Where the user was when a save started: the post-save session swap
  /// reinstalls the workbook, and the install consumes this instead of
  /// resetting the view to the first sheet's A1.
  const viewRestoreRef = useRef<{
    sheetId: string
    row: number
    column: number
    viewRow: number
    viewColumn: number
  } | null>(null)
  /// Fresh handleSave for the AutoSave tick (assigned each render, like
  /// menuActionRef, so the interval closure never goes stale).
  const handleSaveRef = useRef<
    (
      mode: 'save' | 'save-as' | 'recovery',
      quiet?: boolean,
      explicitTarget?: { path: string; overwrite: boolean },
      defaultName?: string,
      session?: 'keep' | 'reopen',
    ) => Promise<SaveOutcome>
  >(() => Promise.resolve({ ok: false }))
  /// Latest MCP bridge handlers (assigned each render; see the install below).
  const mcpSheetHandlersRef = useRef<McpSheetHandlers | null>(null)
  const closeSaveRef = useRef<() => Promise<void>>(() => Promise.resolve())
  const refreshSelectionFormatRef = useRef<() => void>(() => {})
  /// Every zoom entry point (Ctrl+wheel, the status-bar slider, the +/- buttons)
  /// goes through the one function the grid installs, so all of them keep
  /// working while a cell is being edited. It takes the percent the user sees
  /// (zoom-range.ts).
  const applyZoomRef = useRef<(percent: number) => Promise<unknown>>(() => Promise.resolve())
  const chartEditRef = useRef<(chartPath: string, edit: ChartEditData) => void>(() => {})
  const chartVectorRef = useRef<(chartPath: string, range: string) => Promise<ChartVectorRead>>(
    () => Promise.reject(new Error('Workbook not ready.')),
  )
  const shapeEditRef = useRef<(visualId: string, changes: ShapeEditChanges) => void>(() => {})
  /// A3 editing of an existing pivot: context locked when the dialog opens, used
  /// on Apply.
  const pivotEditContextRef = useRef<PivotEditContext | null>(null)
  const [pivotSelectionKey, setPivotSelectionKey] = useState<string | null>(null)
  const lazyPreviewRef = useRef<{
    sessionId: string
    sheetId: string
    plan: ChangePlan
  } | null>(null)

  /** App-scope state bundle for the extracted plan builders (plan-operations.ts). */
  function planContext(): PlanContext {
    return { adapterRef, univerRef, lazyWorkbookRef, lazyPreviewRef, setPreview, autoApplySafePlan }
  }

  /** App-scope refs/state bundle for the extracted pivot actions (pivot-actions.ts). */
  function pivotContext(): PivotActionContext {
    return {
      univerRef,
      lazyWorkbookRef,
      pivotEditContextRef,
      slicers,
      slicerPicker,
      setSlicers,
      setSlicerPicker,
      timelines,
      timelinePicker,
      setTimelines,
      setTimelinePicker,
      markSlicersChanged: () => {
        slicersDirtyRef.current = true
      },
      recordSlicerRemoval: (control) => {
        if (control.partPath === undefined || control.cachePath === undefined) return
        removedSlicerPartsRef.current.push({
          partPath: control.partPath,
          cachePath: control.cachePath,
        })
      },
      setMessage,
      setPendingEdits,
    }
  }

  /** App-scope refs/state bundle for the extracted visual-insert actions (visual-actions.ts). */
  function visualContext(): VisualActionContext {
    return {
      adapterRef,
      univerRef,
      lazyWorkbookRef,
      visualDisposablesRef,
      visualInstallTimerRef,
      chartEditRef,
      chartVectorRef,
      shapeEditRef,
      setMessage,
      setRevision,
      setPreview,
      setPendingEdits,
      pivotContext,
      queueDemoVisualInstall,
      refreshLazyVisuals,
      refreshCellImages,
    }
  }

  /** App-scope refs/state bundle for the extracted data-tool actions (data-tools-actions.ts). */
  function dataToolsContext(): DataToolsContext {
    return { univerRef, lazyWorkbookRef, setMessage, setPendingEdits, setAdvancedFilterColumns }
  }

  function tableDesignContext(): TableDesignContext {
    return {
      univerRef,
      lazyWorkbookRef,
      setMessage,
      setPendingEdits,
      refreshSelection: () => refreshSelectionFormatRef.current(),
      onTableCreated: () => setTableCreatedSeq((seq) => seq + 1),
    }
  }

  function pageLayoutContext(): PageLayoutContext {
    return {
      univerRef,
      lazyWorkbookRef,
      setMessage,
      setPendingEdits,
      refreshPageBreakPreview,
      requestVisualInstall: () => {
        const runtime = univerRef.current
        if (!runtime) return
        queueVisualInstall(
          runtime,
          lazyWorkbookRef,
          visualDisposablesRef,
          visualInstallTimerRef,
          chartEditRef,
          chartVectorRef,
          shapeEditRef,
        )
      },
      runOps: runUiOps,
    }
  }

  // Headless export mode (--headless-export): this renderer lives in a hidden
  // window whose only job is to run the ribbon's own PDF export against a path
  // the CLI chose, then report back so the main process can quit.
  const headlessExportStartedRef = useRef(false)
  useEffect(() => {
    if (headlessExportStartedRef.current) return
    headlessExportStartedRef.current = true
    void (async () => {
      const outPath = (await window.desktopApi?.consumeHeadlessExport?.()) ?? null
      if (!outPath) return
      const report = await runHeadlessRendererExport(
        outPath,
        async () => {
          await pollUntilReady(() => lazyWorkbookRef.current !== null, 'no workbook opened', {
            timeoutMs: 300_000,
          })
          // The PDF layout needs every cell in the grid. Workbooks small enough
          // for formula mode preload themselves; a larger one waits for the
          // user's "Full Load" click, which headless has to make itself.
          await pollUntilReady(
            () => {
              const state = lazyWorkbookRef.current
              if (!state) return false
              if (state.flags.preloadComplete) return true
              const runtime = univerRef.current
              if (runtime && !state.flags.preloadRunning) {
                void startFullLoad(runtime, lazyWorkbookRef, setMessage)
              }
              return false
            },
            'workbook never finished loading',
            { timeoutMs: 540_000, pollMs: 500 },
          )
        },
        (target) => handleExportPdfImpl(pageLayoutContext(), target),
      )
      window.desktopApi?.headlessExportDone?.(report)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per renderer; reads the latest state through refs
  }, [])

  function csvExportContext(): CsvExportContext {
    return {
      univerRef,
      lazyWorkbookRef,
      setMessage,
      requestSaveAs: () => void handleSaveRef.current('save-as'),
    }
  }

  function saveContext(): SaveContext {
    return {
      univerRef,
      lazyWorkbookRef,
      setMessage,
      openLazyWorkbook,
      setPendingEdits,
      readCells: (addresses, sheetId) => readCellsImpl(readContext(), addresses, sheetId),
      // null until the file's own part has been read: an empty array means
      // "clear the part" to the gateway, and a save that lands before the read
      // would wipe the withheld-cell marks the file already carries.
      redactionStates: () =>
        loadedRedactionStatesRef.current === null ? null : redactionStatesRef.current,
      redactionsPending: redactionsPendingSave,
      slicerState: () => {
        // Only a session that changed its slicers rides them on the save:
        // untouched panels keep their parts byte-identical (raw-copied), and
        // a file without slicers never gains any.
        if (!slicersDirtyRef.current) return null
        if (slicers.length === 0 && removedSlicerPartsRef.current.length === 0) {
          return null
        }
        return {
          slicers: slicers.map((slicer) => ({
            sheetId: slicer.sheetId,
            pivotPath: slicer.pivotPath,
            sourceName: slicer.fieldName,
            caption: slicer.caption ?? slicer.fieldName,
            ...(slicer.name === undefined ? {} : { name: slicer.name }),
            ...(slicer.partPath === undefined ? {} : { partPath: slicer.partPath }),
            ...(slicer.cachePath === undefined ? {} : { cachePath: slicer.cachePath }),
            ...(slicer.cacheName === undefined ? {} : { cacheName: slicer.cacheName }),
            items: slicer.members.map((member) => ({
              x: member.x,
              selected: slicer.selected.includes(member.member),
            })),
          })),
          removals: removedSlicerPartsRef.current.map((removal) => ({ ...removal })),
        }
      },
      externalLinkOps: () => pendingExternalLinkOpsRef.current,
      stashViewRestore: (view) => {
        viewRestoreRef.current = view
      },
    }
  }

  function refreshCellImages(): void {
    const runtime = univerRef.current
    if (runtime) {
      queueSparklineInstall(runtime, lazyWorkbookRef, sparklineDisposablesRef, sparklineTimerRef)
    }
  }

  function visualSyncContext(): VisualSyncContext {
    return {
      adapterRef,
      univerRef,
      lazyWorkbookRef,
      chartSyncRef,
      setMessage,
      refreshLazyVisuals,
      refreshDemoVisuals,
    }
  }

  function visualArrangeContext(): VisualArrangeContext {
    return {
      univerRef,
      lazyWorkbookRef,
      shapeEditRef,
      setMessage,
      refreshLazyVisuals,
      setPendingEdits,
      openDialog: (kind, visualId) => setVisualDialog({ kind, visualId }),
      resyncChart: (state, editKey) => queueChartRefResync(visualSyncContext(), state, editKey),
      refreshCellImages,
      viewImage: setViewImage,
    }
  }
  visualCommandRef.current = (command, visualId) =>
    handleVisualCommand(visualArrangeContext(), command, visualId)

  function proposeOperations(
    operations: readonly WorkbookOperation[],
    summary: string,
  ): { ok: true; plan: ChangePlan } | { ok: false; error: string } {
    return proposeOperationsImpl(planContext(), operations, summary)
  }

  function runDeterministicPlan(instruction: string): { text: string; isError?: boolean } {
    return runDeterministicPlanImpl(planContext(), instruction)
  }

  // ---- AI: real LLM agent (falls back to the deterministic planner above
  // when no provider is configured — see isAgentConfigured/handleSend) ----
  const [aiSettings, setAiSettingsState] = useState<AiSettingsV2 | null>(null)
  const aiSettingsRef = useRef<AiSettingsV2 | null>(null)
  aiSettingsRef.current = aiSettings

  /** chaoffice login state for the cloud-tools gate (refreshed on mount and window focus) */
  const chaofficeLoggedInRef = useRef(false)
  useEffect(() => {
    let alive = true
    const refresh = () => {
      void window.desktopApi
        ?.aiChaOfficeStatus()
        .then((s) => {
          if (alive) chaofficeLoggedInRef.current = !!s?.loggedIn
        })
        .catch(() => {})
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      alive = false
      window.removeEventListener('focus', refresh)
    }
  }, [])
  // LOCAL(2026-09-21, d8201ad0): 多会话改造——单份 chat/prompt/attachments 状态与单个
  // agentLoop 由会话池(useAiConversations)+ 每会话隐藏宿主(AiSheetsConversation)取代;
  // preview/aiRunScope/message 属面板级共享资源(§4.5),保留在本组件。上游无同类实现;
  // 收敛条件:上游若原生实现多会话,评估取上游并删除本地会话池。
  const sheetsTempChatIdRef = useRef(`unsaved-${Date.now()}`)
  const conv = useAiConversations(
    {
      filePath: null,
      ...(workbookFile?.sessionId !== undefined
        ? { sessionId: workbookFile.sessionId }
        : {}),
      tempChatId: sheetsTempChatIdRef.current,
    },
    // eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
    { ...(workbookFile?.sessionId !== undefined ? { reloadKey: workbookFile.sessionId } : {}) },
  )
  /** per-conversation view state reported by the hidden hosts (active one renders) */
  const [convViews, setConvViews] = useState<Record<string, SheetsConversationView>>({})
  const convHandlesRef = useRef(new Map<string, SheetsConversationHandle>())
  const registerConvHandle = (chatId: string) => (handle: SheetsConversationHandle) => {
    convHandlesRef.current.set(chatId, handle)
  }
  // adapted(r44 #2872): 上游登录落地广播——本地多会话池架构里 loginRequired 由
  // 会话宿主(AiSheetsConversation)持有、状态卡走 aiChaOfficeStatus 自刷新；
  // 面板级只补一条即时提示（渠道名按本地品牌 aiChaOfficeLoginLanded）
  useEffect(
    () =>
      window.desktopApi?.onChaOfficeLoginLanded?.(() => {
        chaofficeLoggedInRef.current = true
        showToast(t('aiGskLoginOk'), 'success')
      }),
    [],
  )
  const unregisterConvHandle = (chatId: string) => () => {
    convHandlesRef.current.delete(chatId)
  }
  const isChatTab = (tab: AiActiveTab): tab is string =>
    typeof tab === 'string' && tab !== 'assistant' && tab !== 'empty'
  const targetChatId = (): string | null => {
    if (isChatTab(conv.activeTab) && conv.open.some((c) => c.chatId === conv.activeTab)) {
      return conv.activeTab
    }
    return conv.open[0]?.chatId ?? null
  }
  const activeId = targetChatId()
  const activeView = activeId ? convViews[activeId] : undefined
  const activeHandle = activeId ? convHandlesRef.current.get(activeId) : undefined
  // LOCAL(IME): the composer is a controlled textarea; its value must update in the
  // SAME commit as the keystroke. Routing keystrokes through the hidden host
  // (setPrompt → effect → onState → setConvViews) lags one render behind, and
  // React's controlled-value restoration then writes the STALE text back into the
  // textarea mid-composition, killing the IME session — Chinese input dies on the
  // first pinyin keystroke. Keep a synchronous per-conversation draft mirror here;
  // the host stays the owner for send/clear/switch (synced back via the effect below).
  const [composerDrafts, setComposerDrafts] = useState<Record<string, string>>({})
  const prompt = activeId != null ? (composerDrafts[activeId] ?? activeView?.prompt ?? '') : ''
  const setPrompt = (text: string) => {
    if (activeId === null || activeId === undefined) return
    setComposerDrafts((prev) => (prev[activeId] === text ? prev : { ...prev, [activeId]: text }))
    activeHandle?.setPrompt(text)
  }
  // host is authoritative for programmatic prompt changes (send clears, session
  // load) — reflect those into the mirror; typing never fights this because the
  // host's reported value converges to the same text the draft already holds
  useEffect(() => {
    if (activeId === null || activeId === undefined) return
    const viewPrompt = activeView?.prompt ?? ''
    setComposerDrafts((prev) =>
      prev[activeId] === viewPrompt ? prev : { ...prev, [activeId]: viewPrompt },
    )
  }, [activeId, activeView?.prompt])
  const aiBusy = activeView?.busy ?? false
  const chat = activeView?.chat ?? []
  const historicChat = activeView?.historic ?? []
  const attachments = activeView?.attachments ?? []
  const attachedSkills = activeView?.attachedSkills ?? []
  const toggleSkill = (name: string) => activeHandle?.toggleSkill(name)
  const attachNotice = activeView?.attachNotice ?? null
  /** The shell can repeat its queued-open nudge while the renderer starts.
   * Only one picker/open request may own the workbook session at a time. */
  const workbookOpeningRef = useRef(false)
  /** The user stopped the delimited import rather than the file selection:
   *  the open ends with nothing opened, but it is not a failed open. */
  const importCancelledRef = useRef(false)
  /** Current session's projectId/chatId (resolved when the workbook opens) */

  // File renamed externally (in the shell Home list) → sync the title-bar file
  // name (the save path is synced by the main process)
  useEffect(
    () =>
      window.desktopApi?.onWorkbookRenamed?.((newName) => {
        setWorkbookFile((prev) => (prev ? { ...prev, name: newName } : prev))
      }) ?? (() => undefined),
    [],
  )

  // The sidecar process died, so every session id this tab holds is unknown
  // to the replacement. Record the crash: the next range read re-opens the
  // workbook through the normal open path and adopts a live session. Only an
  // actual process death reaches here — a session the app closed or swapped
  // on purpose is not a crash and must not re-open anything.
  useEffect(
    () =>
      window.desktopApi?.onSidecarCrashed?.(() => {
        noteSidecarCrash()
      }) ?? (() => undefined),
    [],
  )

  useEffect(() => {
    setVisualSelectionListener({
      select: (visual) =>
        setSelectedVisual((current) => (current?.id === visual.id ? current : visual)),
      deselect: () => setSelectedVisual(null),
    })
    setChartDialogListener((editKey, dialog) => setChartDialog({ kind: dialog, editKey }))
    setVisualCommandListener((command, visualId) => visualCommandRef.current(command, visualId))
    return () => {
      setVisualSelectionListener(null)
      setChartDialogListener(null)
      setVisualCommandListener(null)
    }
  }, [])

  // The format pane follows the chart selection; deselecting closes it.
  useEffect(() => {
    if (!selectedVisual) setChartDialog(null)
  }, [selectedVisual])

  // ── One-time migration: import legacy localStorage history into project-store ──
  useEffect(() => {
    const api = (window as Window & { projectApi?: typeof window.projectApi }).projectApi
    if (!api) return
    const raw = localStorage.getItem(CHAT_STORAGE_KEY)
    if (!raw) return
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed) || parsed.length === 0) {
        localStorage.removeItem(CHAT_STORAGE_KEY)
        return
      }
      const msgs = parsed.filter(
        (
          e,
        ): e is {
          role: 'user' | 'assistant'
          text: string
          tools?: Array<{ summary: string; isError?: boolean }>
        } =>
          !!e &&
          typeof e === 'object' &&
          ((e as { role: string }).role === 'user' ||
            (e as { role: string }).role === 'assistant') &&
          typeof (e as { text: string }).text === 'string',
      )
      if (msgs.length === 0) {
        localStorage.removeItem(CHAT_STORAGE_KEY)
        return
      }
      // Get the default project's chatId (unsaved-0 marks the file-less default chat)
      const tempChatId = 'unsaved-legacy'
      void api
        .resolveChat({ filePath: null, tempChatId })
        .then(async (ids) => {
          for (const m of msgs) {
            const appendArgs: Parameters<typeof api.appendChat>[0] = {
              projectId: ids.projectId,
              chatId: ids.chatId,
              role: m.role,
              text: m.text,
            }
            if (m.tools && m.tools.length > 0) {
              appendArgs.tools = m.tools.map((t) => ({
                name: '',
                summary: t.summary,
                isError: !!t.isError,
              }))
            }
            await api.appendChat(appendArgs)
          }
          localStorage.removeItem(CHAT_STORAGE_KEY)
        })
        .catch(() => {
          // A failed migration doesn't affect normal use; retried on next launch
        })
    } catch {
      localStorage.removeItem(CHAT_STORAGE_KEY)
    }
  }, [])

  // ── 每会话运行管线(转录/loop/附件)已迁入 AiSheetsConversation 隐藏宿主;
  // 以下仅保留面板级共享的 plan-apply 补丁路由与自动保存(§4.5)──
  // LOCAL(2026-09-22, f5247d3..476e5023): upstream's project-store chat-resolution
  // useEffect (chatContinuesRef/rebindChat/history rehydrate) lives in the legacy
  // single-conversation architecture this fork replaced with the conversation pool
  // + AiSheetsConversation hidden hosts — upstream's edits to it cannot apply here.
  /** the running conversation's last-assistant patch (auto-apply badges, save notes) */
  const activeRunPatchRef = useRef<((fn: (entry: AiChatMessage) => AiChatMessage) => void) | null>(
    null,
  )
  /** AI plans apply asynchronously after propose_operations returns. Run
   * completion waits for these before doing the run's single auto-save. */
  const aiApplyPromisesRef = useRef<Promise<boolean>[]>([])
  const kbAugment = useKbAugment()
  const patchLastAssistant = (fn: (entry: AiChatMessage) => AiChatMessage): void => {
    activeRunPatchRef.current?.(fn)
  }
  // upstream #1944 (usage per reply/session): the session total the composer chip
  // shows — conversation hosts report each run's usage (#1944 挂账销账)
  const [sessionUsage, setSessionUsage] = useState<AiTokenUsageView | undefined>(undefined)
  /** App-level auto-save of a completed run; entries patched via activeRunPatchRef */
  async function autoSaveCompletedAiRun(): Promise<void> {
    const applies = aiApplyPromisesRef.current
    aiApplyPromisesRef.current = []
    if (applies.length === 0) return
    const results = await Promise.all(applies)
    if (!results.some(Boolean)) return
    const state = lazyWorkbookRef.current
    if (!state || journalSize(state.editJournal) === 0) return
    if (!autoSaveRef.current || state.file.needsSaveAs) {
      setMessage(t('appAiChangesNotSaved'))
      if (state.file.needsSaveAs) {
        proposeSaveAsName(state)
        patchLastAssistant(({ autoApplied: _autoApplied, ...entry }) => entry)
      }
      return
    }
    await handleSave('save', true)
    const after = lazyWorkbookRef.current
    if (after && journalSize(after.editJournal) === 0) {
      patchLastAssistant(({ autoApplied: _autoApplied, ...entry }) => entry)
      proposeSaveAsName(after)
    }
  }

  // attachments live per conversation now: route to the active conversation's host
  async function handlePickAttachments(): Promise<void> {
    await activeHandle?.pickAttachments()
  }

  async function handleAddAttachmentPaths(paths: readonly string[]): Promise<void> {
    await activeHandle?.addAttachmentPaths(paths)
  }

  async function handleAddPastedImage(data: ArrayBuffer, ext: string): Promise<void> {
    await activeHandle?.addPastedImage(data, ext)
  }

  /** Files handed over with a request join the composer first, so the send that follows consumes them like picked ones. */
  function handleAttach(files: readonly AttachmentMeta[]): void {
    const seen = new Set(attachmentsRef.current.map((a) => a.path))
    attachmentsRef.current = [...attachmentsRef.current, ...files.filter((a) => !seen.has(a.path))]
    setAttachments(attachmentsRef.current)
  }

  function handleRemoveAttachment(path: string): void {
    activeHandle?.removeAttachment(path)
  }

  function handleStopAgent(): void {
    void activeHandle?.stop()
  }

  /// A citation link in an AI answer ([B12](sheetnav://B12)): jump the grid to
  /// the cited cell or range through the same path the Name Box uses.
  function handleAiCitation(href: string): void {
    const ref = parseSheetNavHref(href)
    if (ref === null) return
    const error = goToReferenceImpl(dataToolsContext(), ref)
    if (error !== null) setMessage(error)
  }

  // LOCAL(2026-09-21, d8201ad0): 弃用 handleNewChat(销毁式清空)——「+ 新建对话」改为
  // conv.create()(无破坏新开 tab);preview/aiRunScope 的清理改挂到会话关闭流程
  // (closeConversation)与业务动作上(§4.5)。
  // LOCAL(2026-09-22, d8201ad0): D12/D13 增量——历史不再是 tab:「🕘」改 AiChatPanel
  // actions 槽常驻图标([+][itime])的下拉浮层,单删/全删确认移入浮层(原 historyConfirm
  // 状态删除);空会话(从未发言)关闭直接丢弃、不进历史(hook close() 内分流)。
  /** Close-flow (D5+D10): stop a running conversation first, then close it into history */
  const [closeConfirmId, setCloseConfirmId] = useState<string | null>(null)
  const closeConversation = async (chatId: string): Promise<void> => {
    const handle = convHandlesRef.current.get(chatId)
    if (handle) await handle.stop()
    conv.close(chatId)
    // the closing conversation owned the frozen scope / pending preview: drop them
    setAiRunScope(undefined)
    setPreview(null)
    lazyPreviewRef.current = null
  }
  const closeFlow = (chatId: string): void => {
    if (conv.runningIds.has(chatId)) {
      setCloseConfirmId(chatId)
      return
    }
    void closeConversation(chatId)
  }

  /** DSL context the AgentSkill reads/writes through — reuses the exact same
   * preview-then-apply path handlePlan/handleLazyPlan already exercise. */
  /** App-scope refs bundle for the extracted workbook readers (ai/workbook-readers.ts). */
  function readContext(): WorkbookReadContext {
    return { univerRef, lazyWorkbookRef, adapterRef, redactionIndexRef }
  }

  /**
   * The index the grid, the tint and the model all read.
   *
   * `redactionStatesRef` holds the marks in file coordinates — where the
   * reader put them, and where a save writes them. The grid is somewhere else
   * after this session's row and column edits, so the index is derived by
   * replaying the journal's structural ops rather than by moving the marks and
   * trying to move them back on undo. The journal is already how a streamed
   * viewport survives the same shift, and it cancels an insert/remove pair on
   * undo, so a mark follows the grid for free and returns with ⌘Z.
   */
  function rebuildRedactionIndex(): void {
    const journal = lazyWorkbookRef.current?.editJournal
    if (!journal) return
    const sheets = getActiveSheetInfo().sheets
    const idByName = new Map(sheets.map((sheet) => [sheet.name, sheet.id]))
    const onScreen = statesOnScreen(redactionStatesRef.current, (name) => {
      const id = idByName.get(name)
      return id === undefined ? [] : (journal.structuralOps.get(id) ?? [])
    })
    redactionIndexRef.current = indexFor(onScreen, sheets)
  }

  function getActiveSheetInfo(): ActiveSheetInfo {
    return getActiveSheetInfoImpl(readContext(), aiRunScopeRef.current)
  }

  /**
   * Re-derive the index whenever the grid's structure changes.
   *
   * A row inserted above a mark leaves it covering whatever shifted down into
   * its place, and the app looks right the whole time — the tint is drawn from
   * the mark — so the leak only appears in the saved file, on the next open, on
   * someone else's machine. The AI's own inserts are refused while a mark would
   * move (`ai/redact-guard.ts`); a person inserting a row from the grid is the
   * case no guard sees.
   */
  const watchStructuralEditsForMarks = (): void => {
    const api = univerRef.current?.univerAPI
    if (!api) return
    api.onCommandExecuted((command: { id?: string }) => {
      if (!command?.id || !STRUCTURAL_EDIT_COMMAND_PATTERN.test(command.id)) return
      rebuildRedactionIndex()
    })
  }

  /** Turn a grid right-click into either a dialog or an immediate clear. */
  function onRedactSelection(request: SelectionRequest) {
    const state = lazyWorkbookRef.current
    if (!state) return
    const workbook = univerRef.current?.univerAPI.getActiveWorkbook()
    const sheetName = workbook?.getSheetBySheetId(request.sheetId)?.getSheetName()
    const intent = redactIntentFor(request, redactionIndexRef.current ?? NO_REDACTIONS, (id) =>
      workbook?.getSheetBySheetId(id)?.getSheetName(),
    )
    if (intent.kind === 'ignore') return
    if (intent.kind === 'clear') {
      // The tint was clicked on the grid, so what arrives is in screen
      // coordinates; the store keeps file coordinates. Same translation the
      // create path makes, so the two actually meet.
      const clearOps = lazyWorkbookRef.current?.editJournal.structuralOps.get(request.sheetId) ?? []
      const clearRow = screenToFile(clearOps, 'row', intent.mark.startRow)
      const clearEndRow = screenToFile(clearOps, 'row', intent.mark.endRow)
      const clearCol = screenToFile(clearOps, 'column', intent.mark.startColumn)
      const clearEndCol = screenToFile(clearOps, 'column', intent.mark.endColumn)
      // The same gesture that withheld it stops withholding it — one item, and
      // no second string in a locale set that must not grow.
      const marked =
        clearRow === null || clearEndRow === null || clearCol === null || clearEndCol === null
          ? undefined
          : redactionStatesRef.current
              .find((entry) => entry.sheetName === intent.sheetName)
              ?.marks.find(
                (mark) =>
                  mark.startRow === clearRow &&
                  mark.endRow === clearEndRow &&
                  mark.startColumn === clearCol &&
                  mark.endColumn === clearEndCol,
              )
      const next =
        clearRow === null || clearEndRow === null || clearCol === null || clearEndCol === null
          ? redactionStatesRef.current
          : clearMark(redactionStatesRef.current, intent.sheetName, {
              ...intent.mark,
              startRow: clearRow,
              endRow: clearEndRow,
              startColumn: clearCol,
              endColumn: clearEndCol,
            })
      redactionStatesRef.current = next
      rebuildRedactionIndex()
      // The tint is the only thing the mark ever did to the reader's own
      // formatting, so clearing has to take it back off.
      if (marked && workbook) {
        try {
          restoreCellFill(
            univerRef.current!,
            request.sheetId,
            workbook.getSheetBySheetId(request.sheetId)!.getRange(a1Of(intent.mark)) as never,
            marked.previousFill,
            workbook.getId(),
          )
        } catch {
          // A cell the grid will not hand out (filtered out, never loaded) is
          // not a reason to keep the mark; the mark is already gone.
        }
      }
      return
    }
    // A single cell offers its own text as the label, so the common case is
    // one word of typing; a range has no text and starts empty.
    let seed = ''
    if (request.isSingleCell) {
      try {
        seed =
          (
            workbook
              ?.getSheetBySheetId(request.sheetId)
              ?.getRange(`${columnLabel(request.startColumn)}${request.startRow + 1}`)
              .getValue() as string | undefined
          )?.slice(0, 24) ?? ''
      } catch {
        // An unreadable cell just means no seed offered.
      }
    }
    setRedactDialog({ ...intent.dialog, seed })
    if (sheetName === undefined) setRedactDialog(null)
  }

  /** Commit the label the reader typed. */
  function onRedactConfirm(label: string) {
    const pending = redactDialog
    setRedactDialog(null)
    if (!pending) return
    const clean = sanitizeLabel(label)
    if (!clean) return
    const workbook = univerRef.current?.univerAPI.getActiveWorkbook()
    const worksheet = workbook?.getSheetBySheetId(pending.sheetId)
    // A mark is written into the package part, so it has to name the cell the
    // FILE has, not the one the grid is showing: this session may have
    // inserted rows above it that the file has never seen. `screenToFile`
    // answers null for a row inserted this session — it has no file coordinate
    // to write down — so the reader is told to save rather than handed a mark
    // the save would later shift a second time.
    const ops = lazyWorkbookRef.current?.editJournal.structuralOps.get(pending.sheetId) ?? []
    const startRow = screenToFile(ops, 'row', pending.startRow)
    const endRow = screenToFile(ops, 'row', pending.endRow)
    const startColumn = screenToFile(ops, 'column', pending.startColumn)
    const endColumn = screenToFile(ops, 'column', pending.endColumn)
    if (startRow === null || endRow === null || startColumn === null || endColumn === null) {
      showToast(t('redactNeedsSavedRow'), 'error')
      return
    }
    const inFile = { startRow, endRow, startColumn, endColumn }
    // buildMark reads the fill, paints the tint and returns both, so the mark
    // cannot be assembled without the value that has to be restored later. The
    // tint is drawn on the grid, so it takes the screen bounds.
    let mark: MarkKey & { label: string; previousFill: string | null } = {
      ...inFile,
      label: clean,
      previousFill: null,
    }
    try {
      if (worksheet) {
        mark = buildMark(worksheet, a1Of(pending), clean, {
          startRow: pending.startRow,
          endRow: pending.endRow,
          startColumn: pending.startColumn,
          endColumn: pending.endColumn,
        })
        // buildMark echoes the bounds it was handed; the stored copy is the
        // file-coord one, the painted one is the screen one.
        mark = { ...mark, ...inFile }
      }
    } catch {
      // A range the grid will not hand out still gets its mark; it just goes
      // unmarked on screen, which is the same state the reader is in anyway
      // for a sheet that has not finished streaming.
    }
    const next = addMark(redactionStatesRef.current, pending.sheetName, mark)
    redactionStatesRef.current = next
    // Not `indexFor(next, …)`: the states are in file coordinates now, and the
    // index the grid reads has to be the screen ones. The same replay the
    // loaded marks go through covers this one.
    rebuildRedactionIndex()
  }

  /** `A1:B2` for a mark's rectangle, for the range the tint is painted on. */
  function a1Of(area: {
    startRow: number
    endRow: number
    startColumn: number
    endColumn: number
  }): string {
    return (
      `${columnLabel(area.startColumn)}${area.startRow + 1}:` +
      `${columnLabel(area.endColumn)}${area.endRow + 1}`
    )
  }

  function sheetsSkillDeps(): SheetsSkillDeps {
    return {
      getActiveSheetInfo,
      aggregateRange: (sheetId, bounds) => aggregateWorkbookRange(readContext(), sheetId, bounds),
      ensureRangeLoaded: async (range, sheetId) => {
        const state = lazyWorkbookRef.current
        if (!state) return true
        // Fully-loaded workbooks (formula mode) have every cell in the grid.
        if (state.flags.preloadComplete) return true
        const runtime = univerRef.current
        const workbook = runtime?.univerAPI.getActiveWorkbook()
        const worksheet =
          sheetId === undefined ? workbook?.getActiveSheet() : workbook?.getSheetBySheetId(sheetId)
        if (!runtime || !worksheet) return false
        // A sheet added this session has no file part to stream from — the
        // grid already holds everything.
        if (!state.file.sheets.some((sheet) => sheet.id === worksheet.getSheetId())) return true
        // Anything reaching here genuinely streams; refuse blocks too large
        // to load in one request.
        if (rangeCellCount(range) > MAX_READ_RANGE_CELLS) return false
        return ensureLazyRangeLoaded(runtime, lazyWorkbookRef, worksheet, range, setMessage)
      },
      readCells: (addresses, sheetId) => readCellsImpl(readContext(), addresses, sheetId),
      readFormats: (addresses, sheetId) => readFormatsImpl(readContext(), addresses, sheetId),
      readSheetFeatures: (sheetId) => readSheetFeaturesImpl(readContext(), sheetId),
      findCells: (options) => findWorkbookCells(readContext(), options),
      selectRange: (sheetId, bounds) =>
        selectWorkbookRange(readContext(), sheetId, bounds, setMessage),
      tracePrecedents: (sheetId, address) =>
        traceWorkbookPrecedents(readContext(), sheetId, address),
      traceDependents: (sheetId, address) =>
        traceWorkbookDependents(readContext(), sheetId, address),
      redactions: () => redactionIndexRef.current ?? NO_REDACTIONS,
      proposeOperations,
      createDocument: (request) => createAiDocument({ univerRef, lazyWorkbookRef }, request),
    }
  }

  useEffect(() => {
    // 挂载一次性拉取会撞上 sidecar 冷启动（bridge 重试覆盖后仍可能失败）——
    // 与 Home 同款：focus + 低频轮询重刷，失败不清空既有设置；另收上游
    // ai:settings-changed 推送（任一渲染层写设置后立即重读）
    let alive = true
    const refresh = () => {
      void window.desktopApi
        .getAiSettings()
        .then((s) => {
          if (alive && s) setAiSettingsState(s)
        })
        .catch(() => {})
    }
    refresh()
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 15000)
    const offSettingsChanged = window.desktopApi.onAiSettingsChanged?.(refresh)
    return () => {
      alive = false
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
      offSettingsChanged?.()
    }
  }, [])

  useEffect(() => {
    // Univer paints the grid on canvas, so it can't follow the CSS tokens —
    // mirror the canvas state into its official darkMode flag: an explicit
    // <html data-doc-theme> pin (chaoffice#1811) wins, otherwise the <html data-theme>
    // state as before
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)')
    const isDarkTheme = () => {
      const docAttr = document.documentElement.getAttribute('data-doc-theme')
      if (docAttr === 'dark') return true
      if (docAttr === 'light') return false
      return (
        document.documentElement.getAttribute('data-theme') === 'dark' ||
        (!document.documentElement.hasAttribute('data-theme') && prefersDark.matches)
      )
    }
    const runtime = createUniver({
      // green selection/highlight instead of Univer's default blue
      theme: greenTheme,
      darkMode: isDarkTheme(),
      locale: LocaleType.EN_US,
      locales: {
        [LocaleType.EN_US]: mergeLocales(
          UniverPresetSheetsCoreEnUS,
          UniverPresetSheetsConditionalFormattingEnUS,
          UniverPresetSheetsFilterEnUS,
          UniverPresetSheetsDataValidationEnUS,
          UniverPresetSheetsNoteEnUS,
          UniverPresetSheetsFindReplaceEnUS,
          UniverPresetSheetsSortEnUS,
          UniverPresetSheetsTableEnUS,
          numberAsTextAlertLocale(UniverPresetSheetsCoreEnUS),
          // last wins per namespace: feed the alert-patched pack through so
          // both sheets-ui patches survive the shallow merge
          hideFromAiLocale(
            insertRowsBelowLocale(numberAsTextAlertLocale(UniverPresetSheetsCoreEnUS)),
            'en',
          ),
        ),
      },
      presets: [
        UniverSheetsCorePreset({
          container: 'univer-container',
          // header: true + toolbar: false renders only the name box + formula
          // bar (the Univer ribbon needs both flags).
          header: true,
          toolbar: false,
          contextMenu: true,
          formulaBar: true,
          footer: {
            sheetBar: true,
            statisticBar: true,
            menus: true,
            // zoom lives in the custom full-width status bar (unified with docs/slides)
            zoomSlider: false,
          },
          statusBarStatistic: true,
          // OOXML resolves style defaults as cell over row over column; the
          // render skeleton defaults to column-wins unless this flag is set.
          sheets: { isRowStylePrecedeColumnStyle: true },
        }),
        UniverSheetsDrawingPreset(),
        UniverSheetsConditionalFormattingPreset(),
        UniverSheetsFilterPreset(),
        UniverSheetsDataValidationPreset(),
        UniverSheetsNotePreset(),
        UniverSheetsFindReplacePreset(),
        UniverSheetsSortPreset(),
        UniverSheetsTablePreset(),
        // No floating table-name chip: its 32px gap above row-0 tables shifts
        // the grid vs Excel and strands the filter overlay at pre-gap coords.
        { plugins: [[UniverSheetsTableUIPlugin, { hideAnchor: true }]] },
      ],
    })
    // must precede the first render: the filter render module registers at
    // lifecycle Rendered, and Excel draws no outline around a filtered range
    installFilterRangeOutlineSuppression(runtime)
    installVeryHiddenSheetGuard(runtime, lazyWorkbookRef)
    loadSnapshotIntoUniver(runtime, initialSnapshot, 'new-workbook', 'Untitled')
    univerRef.current = runtime
    // a throwing construction must not poison the injector's depth counter
    installInjectorResolutionGuard(runtime)
    // find-bar reveals share scrollToCell's broken freeze offset (r135)
    const findRevealDispose = installFindRevealFix(runtime)
    // the grid is sized to the data, so a blank sheet stops scrolling a few
    // columns past its last cell; this extends it ahead of the viewport
    const gridGrowthDispose = installGridGrowth(runtime)
    // View ▸ Split: panes drawn as a freeze that stays out of the journal
    const split = installSplit(runtime, setSplitActive)
    splitRef.current = split
    // Excel's scroll thumbs: sized by the used range and the view, not the sheet
    const virtualScrollbarDispose = installVirtualScrollbar(runtime)
    // pictures, charts and shapes stop at the scrollbars instead of covering them
    const floatClipDispose = installFloatDomScrollbarClip(runtime)
    // the canvas follows its host even while the page is too busy for Univer's
    // idle-time resize
    const canvasResizeDispose = installCanvasResize(runtime)
    // Univer places the open cell editor once; keep it on its cell while the
    // grid scrolls (the bridge refresh is a no-op when no editor is open)
    const editorScrollFollow = installEditorScrollFollow(runtime)
    /// Zoom with a cell editor open. `worksheet.zoom()` runs
    /// SetZoomRatioCommand, whose handler returns false while the editor is
    /// visible (Excel zooms anyway); the operation it delegates to is the same
    /// call without that guard, so every entry point uses it to stay one path.
    /// Two things the command did for us have to be done here: the facade's
    /// SheetZoomChanged event only fires for the command, and the editor
    /// overlay sits wherever Univer last placed it — on open, or on the last
    /// scroll — so it is re-placed on the next frame. It takes the percent the
    /// user sees and draws it at the platform's ratio (zoom-range.ts). Unlike
    /// `worksheet.zoom()` the operation has no 0.1 floor, so 10% on a Mac
    /// draws at 0.075 and is still 10% in the status bar and the file.
    const applyZoom = (percent: number): Promise<unknown> => {
      const workbook = runtime.univerAPI.getActiveWorkbook()
      const sheet = workbook?.getActiveSheet()
      if (!workbook || !sheet) return Promise.resolve()
      const landed = runtime.univer
        .__getInjector()
        .get(ICommandService)
        .executeCommand(SET_ZOOM_OPERATION, {
          unitId: workbook.getId(),
          subUnitId: sheet.getSheetId(),
          zoomRatio: ratioFromPercent(percent),
        })
      setZoomPercent(clampZoomPercent(percent))
      setAiSelectionAskAnchor(null)
      editorScrollFollow.refresh()
      return landed
    }
    applyZoomRef.current = applyZoom
    // Excel's Ready / Enter / Edit indicator in the status bar
    const cellModeDispose = installCellModeWatch(runtime, setCellMode)
    // Load-time wrap-row measures queue until Univer's auto-height
    // interceptor exists (lifecycle Rendered).
    const wrapMeasureDisposable = installWrapMeasureLifecycle(runtime)
    // live theme switching: main.tsx updates data-theme first (its listener
    // registered at bootstrap), so reading the attribute here is safe; the
    // matchMedia listener covers OS appearance flips while in system mode
    const themeService = runtime.univer.__getInjector().get(ThemeService)
    const applyUniverDark = () => {
      themeService.setDarkMode(isDarkTheme())
      crossHighlightRef.current?.refresh()
    }
    const offThemeChanged = window.desktopApi?.onThemeChanged?.(applyUniverDark)
    const offDocThemeChanged = window.desktopApi?.onDocumentThemeChanged?.(applyUniverDark)
    prefersDark.addEventListener('change', applyUniverDark)
    // Undo/redo stack occupancy: the QAT buttons grey out when there is nothing to apply
    const undoRedoService = runtime.univer.__getInjector().get(IUndoRedoService)
    const undoRedoSub = undoRedoService.undoRedoStatus$.subscribe(
      ({ undos, redos }: { undos: number; redos: number }) =>
        setUniverHist({ canUndo: undos > 0, canRedo: redos > 0 }),
    )
    // Programmatic installs (viewport streaming, file loads, merges, row
    // heights, notes, CF/filter rules) run through the same undoable commands
    // as user edits; they all raise journalSuppression, so drop their undo
    // entries there too — a freshly opened workbook starts with an empty
    // stack and undo can never strip loaded file content or layout.
    // The patch must live on the class prototype: the injector hands out a
    // lazy redi proxy, so assigning onto the resolved instance only shadows
    // the proxy — Univer-internal callers keep hitting the real method.
    installJournalSuppressionUndoFilter()
    // Opening a file must not re-measure row heights (Excel renders stored
    // heights verbatim), and clipped multi-line cells must show their FIRST
    // line like Excel does.
    installLoadAutoHeightGate()
    installBorderOverflowExclusionFix()
    installCfEmptySheetFastPath()
    installOtherFormulaAnchor()
    installCellClipAnchorFix()
    // Borders stored on a merged range's main cell must render their edge
    // segments like Excel; stock Univer drops them entirely.
    installMergeBorderFix()
    // Thick borders must read visibly heavier than medium ones like Excel;
    // stock Univer's 3px thick shares the footprint of its smeared 2px medium.
    installThickBorderFix()
    // Mixed-direction cell text (e.g. Arabic year suffixes) must follow
    // Excel's context reading order instead of always rendering ltr.
    installRtlTextDirectionFix()
    // sheetView rightToLeft="1": mirror the grid geometry (column A on the
    // right, headers on the right) while keeping logical indices.
    installSparseSheetRender()
    installGridlinePrecision()
    // Excel's two-pixel selection outline
    installExcelSelectionBorder()
    installRtlGridMirror()
    installDeferredVerticalThumb()
    // Univer defines the right-to-left command/mutation pair but never
    // registers it; without this the View tab's toggle would silently no-op.
    installRightToLeftCommand(runtime)
    installRichTextBidiFix()
    // Excel's "Center Across Selection": center anchor text over its run of
    // blank same-format neighbors instead of folding it inside one cell.
    installCenterContinuousRender()
    installExcelFilterButton()
    // Paragraph-sized plain text cells: draw only the slice that can reach the
    // clip box instead of shaping the whole string every frame.
    installLongTextRender()
    // A whole-cell superscript/subscript (Home ribbon, or <vertAlign> in the
    // file) must draw raised/lowered; Univer's plain painter ignores `va`.
    installVertAlignRender()
    installAutofitWrapBudget()
    // Wrapped auto rows must stack Excel's per-font row height, not the
    // canvas line box (Calibri 10: 12.75 pt per line, not ~10 pt).
    installAutofitLinePitch()
    installHeaderUnhideDebounce()
    installSparseRowGeometry()
    installRangeThemeVisibilityGate(runtime)
    // The dashed border on a copied range is a per-frame animation. It must
    // not keep repainting the scene while nobody is looking at it.
    installCopyAnimationIdle()
    installNumberAsTextAlertSeverity()
    installForceStringMarkGate(runtime.univer.__getInjector().get(SheetInterceptorService))
    // Hold the formula engine's per-chunk recalculation while file data streams
    // in; one merged cycle follows once the chunks stop.
    installFormulaStreamHold(runtime)
    // The window always starts blank now; still consume the one-shot
    // new-blank flag so it doesn't leak into the next workbook open.
    void window.desktopApi?.consumeNewBlankWorkbook?.()
    // Pull any shell-queued workbook ourselves: the shell's 'open' nudge loop
    // gives up after 30s, and on slow dev cold starts Univer mounts later than
    // that — the tab would strand as a blank in-memory workbook (no save, no
    // shapes) with the queued file silently never opened.
    void window.desktopApi?.hasQueuedWorkbook?.().then((queued) => {
      if (queued) void handleInspectWorkbook()
    })
    // Univer 0.25.1 also badges text parseable as date/time, phone numbers, and
    // other long numeric identifiers with "Number stored as text". Those values
    // should remain text, so clear the view type before the built-in marker
    // interceptor (priority 10). Short numeric text ("007", "20%") keeps its
    // warning.
    const dateTextDisposable = runtime.univer
      .__getInjector()
      .get(SheetInterceptorService)
      .intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
        priority: 11,
        effect: InterceptorEffectEnum.Style,
        handler: (cell, _position, next) => {
          if (cell?.t === CellValueType.STRING && typeof cell.v === 'string') {
            if (dateTextKind(cell.v) === 'date-like') return next({ ...cell, t: undefined })
          }
          return next(cell)
        },
      })
    // Copying in a filtered sheet must skip hidden rows;
    // see filtered-copy.ts for why the built-in hook is not enough.
    const filteredCopyDisposable = installFilteredCopyHook(runtime)
    // A sort that cuts a shared formula group keeps the rest of the group (sort-formula-refs.ts).
    const sortFormulaRefsDisposable = installSortFormulaRefs(runtime)
    const cellImageClearDisposable = installCellImageClear(runtime, {
      state: () => lazyWorkbookRef.current,
      changed: (state) => {
        setPendingEdits(journalSize(state.editJournal))
        refreshCellImages()
      },
    })
    // Excel-compatible TSV plain text (TRUE/FALSE, quoted newlines).
    const tsvClipboardDisposable = installTsvClipboardFix(runtime)
    // Formula view: swap formula cells to their formula text per sheet.
    const formulaViewDisposable = installFormulaViewInterceptor(runtime, lazyWorkbookRef)
    // Formula bar shows harvested formula text on streamed workbooks whose
    // closure gave up; display-only, the engine never sees it.
    const formulaTextDisposable = installFormulaTextInterceptor(runtime, lazyWorkbookRef)
    // The fx bar grows to fit a wrapped formula instead of clipping it.
    const formulaBarAutosizeDisposable = installFormulaBarAutosize(runtime)
    const formulaBarSurfaceDisposable = installFormulaBarSurface(runtime)
    const fxButtonDisposable = installFxButtonHook(runtime)
    // The picking side of the cross-workbook range picker (chaoffice#2109): another
    // tab's dialog can arm a pick against this workbook's grid.
    const pickRelayDisposable = installWorkbookPickRelay(runtime)
    // A file formula the engine re-computes into an error shows the file's
    // cached result instead; display-only.
    const cachedValueDisposable = installCachedValueFallbackInterceptor(runtime, lazyWorkbookRef)
    // A wrapped formula result with CR/LF renders its line breaks.
    const formulaNewlineDisposable = installFormulaNewlineDisplay(runtime)
    // A file formula calling a function the engine lacks keeps its cached
    // value at install time — even when IFERROR/ISERROR would otherwise
    // swallow the #NAME? into the fallback literal.
    const functionProbeDisposable = installSupportedFunctionProbe(runtime)
    // Excel-parity number-format display: empty sections, text section,
    // _/* padding, General digit fitting, 1904 date-system serial shift.
    const numberFormatFixDisposable = installNumberFormatFix(
      runtime,
      () => lazyWorkbookRef.current?.file.date1904 === true,
    )
    // Decimal-comma regions: the grid, the editors and the formula bar speak
    // the region's notation; the model stays canonical.
    const numberSeparatorsDisposable = installNumberSeparators(runtime)
    // a language switch with the workbook open: the cells take the new names
    const stopDisplayRepaint = onNumberSeparatorsChange(() => repaintCellText(runtime))
    // Day-first regions: typed dates commit day-first, format in that order.
    const dayFirstDateDisposable = installDayFirstDateEntry(runtime)
    const leadingSignFormulaDisposable = installLeadingSignFormula(runtime)
    // Backspace/Delete remove one character in connected scripts too (genoffice#3166)
    const graphemeDeleteDisposable = installGraphemeDelete(runtime)
    const errorAlignDisposable = installErrorValueAlignment(runtime)
    // CELL("filename") resolves the session's on-disk path; converted
    // imports (needsSaveAs) count as never-saved, like Excel.
    const cellFilenameDisposable = installCellFilenameFunction(runtime, () => {
      const file = lazyWorkbookRef.current?.file
      // A CSV session's on-disk identity is the original .csv, not the
      // converted temp copy the session streams from.
      return file && !file.needsSaveAs ? (file.csvPath ?? file.path ?? null) : null
    })
    // RATE converges near -100% via bisection instead of erroring.
    const rateFallbackDisposable = installRateFallback(runtime)
    // LOOKUP over a 2-D lookup_vector still answers from result_vector, the
    // way Excel reduces the range, instead of the engine's array form.
    const lookupVectorDisposable = installLookupArrayVectorFix(runtime)
    // MINIFS/MAXIFS over zero matching cells return 0, not blank.
    const ifsEmptySetDisposable = installIfsEmptySetFix(runtime)
    // GROUPBY/PIVOTBY with Excel's bare-function argument shape.
    const excel365AggregatorsDisposable = installExcel365Aggregators(runtime)
    const excel365Disposable = installExcel365Functions(runtime)
    // Text numbers coerce by the session's separators, like Excel: "15,68"
    // computes as 15.68 under a comma-decimal language instead of the #VALUE!
    // the engine's en-US parse leaves there (chaoffice#2883).
    const localeCoercionDisposable = installFormulaLocaleCoercion(getLang)
    // Repeated *IF(S) '=' compares on text columns survive the inverted-
    // index cache when the criteria was number-coerced ("2026-06").
    const criteriaCompareCacheDisposable = installCriteriaCompareCacheFix()
    // Escaped quotes ("") no longer shift lexer indices and silently
    // rewrite committed formulas.
    const formulaLexerFixDisposable = installFormulaLexerFix(runtime)
    // Renaming a sheet to a case variant of itself is not a duplicate.
    const sheetRenameFixDisposable = installSheetRenameFix()
    // Arrow keys stop at the sheet edge instead of wrapping to the far side.
    const selectionWrapGuardDisposable = installSelectionWrapGuard(runtime)
    // Arrows on a multi-cell selection collapse to the active cell first,
    // then move one step (Excel), instead of stepping past the range edge.
    const arrowCollapseDisposable = installArrowCollapse(runtime)
    const sheetProtectionDisposable = installSheetProtectionGuard(runtime, {
      getState: () => lazyWorkbookRef.current,
      notifyPreview: notifyPreviewWait,
      notify: (message) => {
        setMessage(message)
        showToast(message, 'error')
      },
    })
    const previewPermissionSub = runtime.univer
      .__getInjector()
      .get(SheetPermissionCheckController)
      .triggerPermissionUIEvent$.subscribe(() => {
        if (previewLock.current !== null) notifyPreviewWait()
      })
    const streamedColumnWidthDisposable = installStreamedColumnWidth(runtime, lazyWorkbookRef)
    const ctrlDragFillDisposable = installCtrlDragFill(runtime)
    // The grid's right-click item that withholds the selected cells from the
    // AI. Contributed to Univer's own menu rather than replacing it, so every
    // built-in item keeps working.
    const redactMenuDisposable = installRedactMenu(runtime, onRedactSelection)
    // A context-menu submenu re-hovered within Univer's close delay stays
    // invisible; re-trigger its positioning (chaoffice#337).
    const contextSubmenuReopenDisposable = installContextSubmenuReopenFix()
    // Moving to another item closes the open submenu at once, as a macOS
    // menu does, instead of after Univer's 500 ms delay.
    const contextSubmenuSwitchDisposable = installContextSubmenuSwitch()
    // Enter in a context-menu count box (insert N rows/columns, column
    // width) runs the row's action instead of only committing the number.
    installMenuInputEnter(runtime)
    const cellContextMenuDisposable = installCellContextMenu(runtime)
    // Pasting into an anchor-shaped target (rows a multiple, columns
    // narrower than the copy — or vice versa) repeats like Excel.
    installClipboardAnchorTile(runtime)
    // Row-header double-click autofits every selected row, like Excel.
    const multiRowAutofitDisposable = installMultiRowAutofit(runtime)
    // Ctrl/Cmd+Arrow data-edge jumps must stop at formula cells even when
    // their values are empty strings or not yet materialized (cache mode).
    registerExcelJumpNav(runtime)
    // Ctrl+arrow (mac: Option) word jumps inside the cell editor / formula bar
    registerEditorWordJump(runtime)
    // Excel-standard keys Univer doesn't ship: worksheet-tab switching,
    // Ctrl+Home/End, Home, whole row/column selection. The used-end hint
    // covers streamed workbooks whose cell matrix is a loaded window.
    registerExcelShortcuts(runtime, (subUnitId) => {
      const state = lazyWorkbookRef.current
      if (!state) return null
      const sheet = state.file.sheets.find((candidate) => candidate.id === subUnitId)
      if (!sheet || sheet.rowCount <= 0 || sheet.columnCount <= 0) return null
      // positional mapping: an insert/delete moves the used end only when it
      // sits at or before it — a distant insert in the empty grid does not
      const ops = state.editJournal.structuralOps.get(subUnitId) ?? []
      const row = lastSurvivingScreenLine(ops, 'row', sheet.rowCount - 1)
      const column = lastSurvivingScreenLine(ops, 'column', sheet.columnCount - 1)
      return row !== null && column !== null ? { row, column } : null
    })
    // Wide expression CF rules register folded/windowed formula ranges so
    // the engine stops rebuilding millions of per-cell dependency trees on
    // every stream-in recalculation (chaoffice#158).
    const cfFormulaFoldDisposable = installCfFormulaFold(runtime)
    // duplicateValues / uniqueValues compare display text like Excel (1981233
    // and "1981233" are duplicates).
    const cfDisplayKeyDisposable = installCfDisplayKeyCompare(runtime)
    // Empty-value formula results (IFERROR/IF/CHOOSE over blank refs)
    // display as 0 like Excel.
    const nullResultDisposable = installFormulaNullResultFix(runtime)
    // Copy/cut load their selection into the lazy window first so streamed
    // workbooks don't serialize blanks for never-viewed rows.
    const copyMaterializeDisposable = installCopyMaterialize(runtime, lazyWorkbookRef, setMessage)
    // Footer statistics on streamed workbooks aggregate the real file, not
    // the loaded window (a whole-column count read 191 on a 185k-row file).
    const statusBarFileStatsDisposable = installStatusBarFileStats({
      runtime,
      lazyWorkbookRef,
      aggregate: (sheetId, bounds) =>
        aggregateWorkbookRange(readContext(), sheetId, bounds, { skipFileHiddenRows: true }),
    })
    // Validation dropdowns and input messages follow the active cell, matching Excel.
    const dataValidationChromeDisposable = installActiveCellDataValidationChrome(runtime)
    // Excel shows no invalid-data marker until Circle Invalid Data is run.
    const dataValidationMarkerDisposable = installInvalidDataMarkerSuppression(runtime)
    const threadedCommentDisposable = installThreadedCommentAffordances(runtime, {
      theme: () => (isDarkTheme() ? 'dark' : 'light'),
      onHover: setThreadHover,
    })
    // A note that carries a picture shows it under Univer's note popup: the
    // popup itself is text-only (see note-pictures.ts).
    const notePopupCardDisposable = installNotePopupCard(runtime, {
      picturesAt: notePictureAt,
      onCard: setNotePopupCard,
    })
    threadStore.onChange = (sheetId) => {
      const state = lazyWorkbookRef.current
      if (!state) return
      recordNoteChange(state.editJournal, sheetId)
      setPendingEdits(journalSize(state.editJournal))
    }
    void window.desktopApi.getUserDisplayName?.().then((name) => threadStore.setAuthor(name))
    const offAuthorChanged = window.desktopApi.onUserDisplayNameChanged?.((name) =>
      threadStore.setAuthor(name),
    )
    // Univer's own UI (rule-management panels, dialogs) follows the app
    // language instead of hard-coded English.
    void applyUniverLocale(runtime, getLang())
    // Rule-management panels show what each rule actually does: list options /
    // source range, CF formula text, ⚠ on #REF! dead rules.
    const ruleDetailDisposable = installRuleDetail(runtime)
    // Ctrl+F covers every row of a streamed workbook, not just the loaded
    // window: the bridge pages the underlying file for out-of-window hits.
    const lazyFindDisposable = installLazyFindBridge({ runtime, lazyWorkbookRef, setMessage })
    // Replace mode searches as you type, like find mode, so Replace / Replace
    // All enable without a separate Find click.
    const replaceAutoSearchDisposable = installReplaceAutoSearch(
      runtime.univer.__getInjector().get(IFindReplaceService),
    )
    // A canvas extension highlights the active row and column without
    // allocating per-selection float DOM or covering interactive visuals.
    crossHighlightRef.current = installCrossHighlight(runtime, {
      theme: () => (isDarkTheme() ? 'dark' : 'light'),
    })
    // Excel's headers: grey labels, the selected rows/columns in bold green
    const headerEcho = installHeaderEcho(runtime, () => (isDarkTheme() ? 'dark' : 'light'))
    const gutterHost = document.querySelector<HTMLElement>('.workbook-area')
    outlineGutterRef.current = gutterHost
      ? installOutlineGutter({
          runtime,
          host: gutterHost,
          state: () => lazyWorkbookRef.current,
          onToggleGroup: (axis, group, collapsed) =>
            toggleOutlineGroup(dataToolsContext(), axis, group, collapsed),
          onLevel: (axis, level) => showOutlineLevel(dataToolsContext(), axis, level),
        })
      : null
    const scrollDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.Scroll,
      (params) => {
        setAiSelectionAskAnchor(null)
        const { worksheet } = params
        // The event carries the true post-scroll position; getVisibleRange
        // inside loadVisibleRange lags a frame.
        const eventStart = params as { sheetViewStartRow?: number; sheetViewStartColumn?: number }
        void loadVisibleRange(
          runtime,
          lazyWorkbookRef,
          worksheet,
          setMessage,
          typeof eventStart.sheetViewStartRow === 'number' &&
            typeof eventStart.sheetViewStartColumn === 'number'
            ? { row: eventStart.sheetViewStartRow, column: eventStart.sheetViewStartColumn }
            : undefined,
        )
        let visible: ReturnType<typeof worksheet.getVisibleRange>
        try {
          visible = worksheet.getVisibleRange()
        } catch {
          // The lazy loader falls back to the top-left viewport while Univer
          // replaces its scroll controller; visual installation can wait.
          return
        }
        const viewportKey = visible
          ? `${worksheet.getSheetId()}:${visible.startRow}:${visible.endRow}:${visible.startColumn}:${visible.endColumn}`
          : worksheet.getSheetId()
        if (visualViewportKeyRef.current === viewportKey) return
        visualViewportKeyRef.current = viewportKey
        queueVisualInstall(
          runtime,
          lazyWorkbookRef,
          visualDisposablesRef,
          visualInstallTimerRef,
          chartEditRef,
          chartVectorRef,
          shapeEditRef,
        )
        queueSparklineInstall(runtime, lazyWorkbookRef, sparklineDisposablesRef, sparklineTimerRef)
      },
    )
    const zoomDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.SheetZoomChanged,
      ({ worksheet }) => {
        setAiSelectionAskAnchor(null)
        setZoomPercent(percentFromRatio(worksheet.getZoom()))
      },
    )
    // In-cell editor open/closed, read by the AutoSave tick: saving reloads
    // the workbook and would wipe an in-progress edit.
    const editStartDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.SheetEditStarted,
      () => {
        editingCellRef.current = true
        setAiSelectionAskAnchor(null)
      },
    )
    const editEndDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.SheetEditEnded,
      () => {
        editingCellRef.current = false
      },
    )
    const sheetDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.ActiveSheetChanged,
      ({ activeSheet }) => {
        setActiveSheetId(activeSheet.getSheetId())
        if (installingFileSkeleton.current) return
        syncProgressivePreview(activeSheet.getSheetId())
        setAiSelectionAskAnchor(null)
        const state = lazyWorkbookRef.current
        const sheetId = activeSheet.getSheetId()
        const viewport = loadVisibleRange(runtime, lazyWorkbookRef, activeSheet, setMessage)
        if (state?.closure.bySheet) {
          const afterViewport = () => loadProgressiveSheetIndexes(runtime, state, sheetId)
          void viewport.then(afterViewport, afterViewport)
        }
        // formula view is per-sheet (sheetView/@showFormulas)
        applyShowFormulasView(runtime, lazyWorkbookRef.current, activeSheet.getSheetId())
        // zoom is per-sheet state; echo the new sheet's level
        setZoomPercent(percentFromRatio(activeSheet.getZoom()))
        refreshSelectionFormatRef.current()
        visualViewportKeyRef.current = ''
        if (!lazyWorkbookRef.current) {
          queueDemoVisualInstall(runtime)
        }
        queueVisualInstall(
          runtime,
          lazyWorkbookRef,
          visualDisposablesRef,
          visualInstallTimerRef,
          chartEditRef,
          chartVectorRef,
          shapeEditRef,
        )
        queueSparklineInstall(runtime, lazyWorkbookRef, sparklineDisposablesRef, sparklineTimerRef)
        // Print-area markers are per-sheet; the newly active sheet's areas
        // resolve fresh (structural ops may have shifted them while hidden).
        void loadVisibleRange(runtime, lazyWorkbookRef, activeSheet, setMessage).then(() =>
          refreshPrintAreaMarkers(),
        )
      },
    )
    const editDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.BeforeSheetEditStart,
      (event) => {
        const state = lazyWorkbookRef.current
        if (!state) return
        const sheetId = event.worksheet.getSheetId()
        const sheet = state.file.sheets.find((candidate) => candidate.id === sheetId)
        if (!sheet) return
        if (sheet.progressive && !state.sheetProtections.has(sheetId)) {
          event.cancel = true
          notifyPreviewWait()
          return
        }
        // Pivot output is baked into the worksheet; editing it would corrupt
        // the file's pivot semantics. Protected in every load mode.
        if (
          sheet.pivotRanges.some(
            (range) =>
              event.row >= range.startRow &&
              event.row <= range.endRow &&
              event.column >= range.startColumn &&
              event.column <= range.endColumn,
          )
        ) {
          event.cancel = true
          setMessage(t('appPivotCellNoEdit'))
          return
        }
        // Fully-loaded workbooks have nothing left to stream in.
        if (state.flags.preloadComplete) return
        // Editing a cell whose original content hasn't streamed in yet would
        // silently overwrite data the user never saw. Beyond the file's used
        // range every cell is genuinely empty, so those edits are safe — and
        // so are rows/columns inserted this session (journal-owned, nothing
        // streams into them). Bounds are screen-space: structural ops shift
        // the data extent.
        const ops = state.editJournal.structuralOps.get(sheetId) ?? []
        const beyondData =
          event.row >= sheet.rowCount + netAxisDelta(ops, 'row') ||
          event.column >= sheet.columnCount + netAxisDelta(ops, 'column')
        const journalOwned =
          ops.length > 0 &&
          (screenToFile(ops, 'row', event.row) === null ||
            screenToFile(ops, 'column', event.column) === null)
        const loaded = state.loadedRanges.get(sheetId)
        const inLoaded =
          loaded !== undefined &&
          event.row >= loaded.startRow &&
          event.row <= loaded.endRow &&
          event.column >= loaded.startColumn &&
          event.column <= loaded.endColumn
        // frozen rows and columns (or a split's panes) stay loaded
        const panes = pinnedPanes(state, sheetId, sheet)
        const pinnedRows = pinnedRowBand(panes)
        const pinnedColumns = pinnedColumnBand(panes)
        const inFrozen =
          loaded !== undefined &&
          ((pinnedRows !== null && event.row >= pinnedRows[0] && event.row <= pinnedRows[1]) ||
            (pinnedColumns !== null &&
              event.column >= pinnedColumns[0] &&
              event.column <= pinnedColumns[1]))
        if (!beyondData && !journalOwned && !inLoaded && !inFrozen) {
          event.cancel = true
          setMessage(t('appAreaStreaming'))
        }
      },
    )
    const calcEndDisposable = runtime.univerAPI.getFormula().calculationEnd((executed) => {
      if (executed === FormulaExecutedStateType.SUCCESS) {
        flushPendingChartDataSync(visualSyncContext())
      }
    })
    const journalDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.CommandExecuted,
      (event) => {
        if (journalSuppression.active) return
        // The formula engine re-applies cached results with these execution
        // options; they are derived state, never user edits. They can still
        // land inside a chart series' c:f range, so dirty those cells for the
        // live chart sync (the user's own edit already queued its bounds).
        const options = event.options as { fromFormula?: boolean } | undefined
        const resultSync = formulaResultSyncBounds(
          { id: event.id, options, params: event.params },
          (id) => id === SET_RANGE_VALUES_MUTATION,
          cellValueBounds,
        )
        // Only after a user edit: the recalculation on open and volatile
        // cells must not journal a chart edit into an untouched workbook.
        const resultState = lazyWorkbookRef.current
        if (resultSync && (!resultState || journalHasEdits(resultState.editJournal))) {
          queueChartDataSync(resultSync.sheetId, resultSync.bounds)
        }
        if (options?.fromFormula) return
        // The copy finished (or failed); a stale source must not claim a
        // later, unrelated insert-sheet.
        if (event.id === COPY_SHEET_COMMAND) {
          pendingCopySource = undefined
          return
        }
        const rowColumn = ROW_COLUMN_MUTATIONS[event.id]
        const merge = MERGE_MUTATIONS[event.id]
        const axisAttr = AXIS_ATTR_MUTATIONS[event.id]
        if (
          event.id !== SET_RANGE_VALUES_MUTATION &&
          event.id !== SET_NUMFMT_MUTATION &&
          event.id !== REMOVE_NUMFMT_MUTATION &&
          !rowColumn &&
          !merge &&
          !axisAttr &&
          !SHEET_LIFECYCLE_MUTATIONS.has(event.id) &&
          event.id !== REORDER_RANGE_MUTATION &&
          !FILTER_MUTATIONS.has(event.id) &&
          !CF_MUTATIONS.has(event.id) &&
          !DV_MUTATIONS.has(event.id) &&
          !DEFINED_NAME_MUTATIONS.has(event.id) &&
          !NOTE_MUTATIONS.has(event.id) &&
          event.id !== MOVE_RANGE_MUTATION &&
          event.id !== MOVE_ROWS_MUTATION &&
          event.id !== SET_FROZEN_MUTATION &&
          event.id !== HELD_FREEZE_MUTATION &&
          event.id !== TOGGLE_GRIDLINES_MUTATION &&
          event.id !== SET_RIGHT_TO_LEFT_MUTATION &&
          event.id !== SET_ZOOM_OPERATION &&
          event.id !== SET_ZOOM_COMMAND
        ) {
          return
        }
        const state = lazyWorkbookRef.current
        if (!state) {
          // Demo mode journals nothing, but chart↔data sync still applies.
          if (event.id === SET_RANGE_VALUES_MUTATION) {
            const demoParams = event.params as
              { subUnitId?: string; cellValue?: unknown } | undefined
            const bounds = cellValueBounds(demoParams?.cellValue)
            if (demoParams?.subUnitId && bounds) queueChartDataSync(demoParams.subUnitId, bounds)
          }
          return
        }
        const params = event.params as
          | {
              unitId?: string
              subUnitId?: string
              cellValue?: unknown
              range?: IRange
              ranges?: IRange[]
              order?: Record<number, number>
              name?: string
              sheet?: { id?: string; name?: string }
            }
          | undefined
        if (params?.unitId !== `file-${state.file.sha256}`) return
        if (SHEET_LIFECYCLE_MUTATIONS.has(event.id)) {
          if (event.id === 'sheet.mutation.insert-sheet') {
            const { id, name } = params.sheet ?? {}
            if (typeof id === 'string' && typeof name === 'string') {
              if (pendingCopySource !== undefined) {
                recordSheetDuplicate(state.editJournal, id, name, pendingCopySource)
                threadStore.copySheet(pendingCopySource, id)
                if (
                  lazySheetMeta(state, pendingCopySource) &&
                  !(state.formulaMode && state.flags.preloadComplete)
                ) {
                  state.streamAliases.set(id, pendingCopySource)
                  const resident = state.loadedRanges.get(pendingCopySource)
                  if (resident) state.loadedRanges.set(id, resident)
                  // The copy becomes active before this handler ran; its
                  // first viewport load found no meta and bailed.
                  setTimeout(() => {
                    if (lazyWorkbookRef.current !== state) return
                    const copy = runtime.univerAPI.getActiveWorkbook()?.getSheetBySheetId(id)
                    if (copy) void loadVisibleRange(runtime, lazyWorkbookRef, copy, setMessage)
                  }, 0)
                }
                pendingCopySource = undefined
              } else {
                recordSheetInsert(state.editJournal, id, name)
                // a new sheet starts at Univer's own 1.0, not at what 100% draws
                // at on this platform (zoom-range.ts): it would show larger than
                // the workbook's other sheets
                if (SHEET_ZOOM_BASE !== 1) {
                  setTimeout(() => {
                    const workbook = runtime.univerAPI.getActiveWorkbook()
                    const added = workbook?.getSheetBySheetId(id)
                    if (!workbook || !added || added.getZoom() !== 1) return
                    // the operation, not `zoom()`: that is refused while a cell is edited
                    void runtime.univer
                      .__getInjector()
                      .get(ICommandService)
                      .executeCommand(SET_ZOOM_OPERATION, {
                        unitId: workbook.getId(),
                        subUnitId: id,
                        zoomRatio: ratioFromPercent(100),
                      })
                      .then(() => {
                        // the operation raises no zoom event, and the sheet was activated at 1.0
                        if (workbook.getActiveSheet()?.getSheetId() === id) {
                          setZoomPercent(percentFromRatio(added.getZoom()))
                        }
                      })
                  }, 0)
                }
              }
            }
          } else if (event.id === 'sheet.mutation.remove-sheet') {
            if (typeof params.subUnitId === 'string') {
              recordSheetRemove(state.editJournal, params.subUnitId)
              threadStore.removeSheet(params.subUnitId)
            }
          } else if (event.id === 'sheet.mutation.set-worksheet-order') {
            recordSheetOrderChange(state.editJournal)
          } else if (event.id === 'sheet.mutation.set-worksheet-hidden') {
            const hidden = (params as { hidden?: number | boolean }).hidden
            if (typeof params.subUnitId === 'string' && hidden !== undefined) {
              const originallyHidden =
                state.file.sheets.find((sheet) => sheet.id === params.subUnitId)?.hidden ?? false
              recordSheetHidden(
                state.editJournal,
                params.subUnitId,
                hidden === true || hidden === 1,
                originallyHidden,
              )
            }
          } else if (event.id === 'sheet.mutation.set-tab-color') {
            if (typeof params.subUnitId === 'string') {
              recordSheetTabColor(
                state.editJournal,
                params.subUnitId,
                (params as { color?: unknown }).color,
                state.file.sheets.find((sheet) => sheet.id === params.subUnitId)?.tabColor,
              )
            }
          } else if (typeof params.subUnitId === 'string' && typeof params.name === 'string') {
            const originalName = state.file.sheets.find(
              (sheet) => sheet.id === params.subUnitId,
            )?.name
            // The live sync matches series refs against live sheet names, so
            // in-memory refs must follow the rename (the file's own c:f refs
            // are rewritten independently at save time).
            const previousName =
              state.editJournal.sheets.renamed.get(params.subUnitId) ??
              state.editJournal.sheets.added.get(params.subUnitId)?.name ??
              originalName
            recordSheetRename(state.editJournal, params.subUnitId, params.name, originalName)
            if (previousName !== undefined && previousName !== params.name) {
              renameChartRefsForSheet(state, previousName, params.name)
            }
          }
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        // Move-range carries its sheet ids inside from/to, not at top level.
        if (event.id === MOVE_RANGE_MUTATION) {
          const move = event.params as
            | {
                from?: { subUnitId?: string; value?: unknown }
                to?: { subUnitId?: string; value?: unknown }
                fromRange?: IRange
                toRange?: IRange
              }
            | undefined
          const fromSheet = move?.from?.subUnitId ?? params.subUnitId
          const toSheet = move?.to?.subUnitId ?? params.subUnitId
          const fromRange = move?.fromRange ?? matrixBounds(move?.from?.value)
          const toRange = move?.toRange ?? matrixBounds(move?.to?.value)
          if (fromSheet && fromRange) journalRangeSnapshot(runtime, state, fromSheet, fromRange)
          if (toSheet && toRange) journalRangeSnapshot(runtime, state, toSheet, toRange)
          if (fromSheet && fromRange && toSheet && toRange) {
            threadStore.moveRange(fromSheet, fromRange, toSheet, toRange)
          }
          // Moved cells feed charts too, same as value mutations.
          if (fromSheet && fromRange) queueChartDataSync(fromSheet, fromRange)
          if (toSheet && toRange) queueChartDataSync(toSheet, toRange)
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        // Workbook-level: defined-name mutations carry no subUnitId.
        if (DEFINED_NAME_MUTATIONS.has(event.id)) {
          recordDefinedNamesChange(state.editJournal)
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        // The sheets-note mutations name their sheet `sheetId`, not
        // `subUnitId` — they must be handled before the generic subUnitId
        // guard, which silently swallowed every note edit (notes changed on
        // screen but never reached the save).
        if (NOTE_MUTATIONS.has(event.id)) {
          const noteSheetId = (params as { sheetId?: string }).sheetId ?? params.subUnitId
          if (noteSheetId) {
            recordNoteChange(state.editJournal, noteSheetId)
            setPendingEdits(journalSize(state.editJournal))
          }
          return
        }
        if (!params.subUnitId) return
        if (axisAttr) {
          const attrParams = event.params as {
            ranges?: IRange[]
            rowHeight?: number | Record<number, number>
            colWidth?: number | Record<number, number>
            autoHeightInfo?: number | Record<number, number>
          }
          const uniform = axisAttr.axis === 'row' ? attrParams.rowHeight : attrParams.colWidth
          // a row of no pixels saves as one pixel: the save refuses a size of 0
          const toFileSize = (pixels: number): number =>
            axisAttr.axis === 'row'
              ? Math.max(Math.round(pixels * 0.75 * 100) / 100, 0.75)
              : pixelsToCharacterWidth(pixels)
          for (const range of attrParams.ranges ?? []) {
            const start = axisAttr.axis === 'row' ? range.startRow : range.startColumn
            const end = axisAttr.axis === 'row' ? range.endRow : range.endColumn
            if (!Number.isInteger(start) || !Number.isInteger(end) || end < start) continue
            if (end - start >= 100_000) continue
            const sizeKind = axisAttr.axis === 'row' ? 'set-row-size' : 'set-col-size'
            if (axisAttr.kind === 'hidden') {
              recordStructuralOp(state.editJournal, params.subUnitId, {
                kind: axisAttr.axis === 'row' ? 'set-rows-hidden' : 'set-cols-hidden',
                start,
                end,
                hidden: axisAttr.hidden === true,
              })
            } else if (axisAttr.kind === 'auto-size') {
              // Setting an explicit height ALSO emits this mutation with
              // autoHeightInfo=0 (auto off) — only auto ON resets the height.
              const info = attrParams.autoHeightInfo
              if (typeof info === 'number') {
                if (info === 1) {
                  recordStructuralOp(state.editJournal, params.subUnitId, {
                    kind: sizeKind,
                    start,
                    end,
                    size: null,
                  })
                }
              } else if (info && typeof info === 'object') {
                const rows = runtime.univerAPI
                  .getActiveWorkbook()
                  ?.getSheetBySheetId(params.subUnitId)
                  ?.getSheet()
                  .getRowManager()
                for (let line = start; line <= end; line += 1) {
                  if (info[line] === 0) {
                    // Undoing an auto-fit turns auto off again and sends no
                    // height: the row shows its own height once more, so that
                    // is what the save writes, not the fit it replaces.
                    const pixels = rows?.getRow(line)?.h
                    recordStructuralOp(state.editJournal, params.subUnitId, {
                      kind: sizeKind,
                      start: line,
                      end: line,
                      size: typeof pixels === 'number' && pixels > 0 ? toFileSize(pixels) : null,
                    })
                    continue
                  }
                  // An undo restores "never set", which is auto as well.
                  recordStructuralOp(state.editJournal, params.subUnitId, {
                    kind: sizeKind,
                    start: line,
                    end: line,
                    size: null,
                  })
                }
              }
            } else if (typeof uniform === 'number') {
              recordStructuralOp(state.editJournal, params.subUnitId, {
                kind: sizeKind,
                start,
                end,
                size: toFileSize(uniform),
              })
            } else if (uniform && typeof uniform === 'object') {
              // Per-line sizes (undo restores): one op per line in the range.
              for (let line = start; line <= end; line += 1) {
                const pixels = uniform[line]
                if (typeof pixels !== 'number') continue
                recordStructuralOp(state.editJournal, params.subUnitId, {
                  kind: sizeKind,
                  start: line,
                  end: line,
                  size: toFileSize(pixels),
                })
              }
            }
          }
          // Resizes and hidden lines move the automatic page boundaries.
          if (pageBreakLayersRef.current.has(params.subUnitId)) {
            installPageBreakLayers(params.subUnitId)
          }
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        if (FILTER_MUTATIONS.has(event.id)) {
          recordFilterChange(state.editJournal, params.subUnitId)
          if (
            event.id === 'sheet.mutation.set-filter-range' &&
            isLargeFilterSheet(state, params.subUnitId)
          ) {
            const worksheet = runtime.univerAPI
              .getActiveWorkbook()
              ?.getSheetBySheetId(params.subUnitId)
            if (worksheet) extendLargeFilterRange(runtime, state, worksheet)
          }
          if (event.id === 'sheet.mutation.remove-filter') {
            resetLargeFilter(state, params.subUnitId)
            const worksheet = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()
            if (worksheet?.getSheetId() === params.subUnitId) {
              void loadVisibleRange(runtime, lazyWorkbookRef, worksheet, setMessage)
            }
          }
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        if (CF_MUTATIONS.has(event.id)) {
          recordCfChange(state.editJournal, params.subUnitId)
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        if (DV_MUTATIONS.has(event.id)) {
          if (params.subUnitId) {
            recordDvChange(state.editJournal, params.subUnitId)
            setPendingEdits(journalSize(state.editJournal))
          }
          return
        }
        // the freeze a split sheet holds aside is still the sheet's own: saved like one
        const heldFreeze = event.id === HELD_FREEZE_MUTATION
        if (event.id === SET_FROZEN_MUTATION || heldFreeze) {
          const freeze = event.params as
            | {
                subUnitId?: string
                startRow?: number
                startColumn?: number
                ySplit?: number
                xSplit?: number
              }
            | undefined
          if (isViewSplit(event.params)) {
            // A view split is no freeze of the sheet: nothing to journal or
            // save. Its panes stay on screen like frozen ones, so the
            // streaming eviction guard and strip loaders keep and fetch
            // them, wherever the top pane's rows start; once it ends, the
            // sheet's own freeze is what they keep again.
            if (freeze?.subUnitId) {
              setSplitPanes(
                state,
                freeze.subUnitId,
                splitRef.current?.sheetId() === freeze.subUnitId ? panesOfFreeze(freeze) : null,
              )
              state.frozenStripKeys.delete(freeze.subUnitId)
              state.frozenRowStripKeys.delete(freeze.subUnitId)
              const splitSheet = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()
              if (splitSheet?.getSheetId() === freeze.subUnitId) {
                void loadVisibleRange(runtime, lazyWorkbookRef, splitSheet, setMessage)
              }
            }
            return
          }
          // the sheet's own freeze (the split controller has already let a
          // split go when one takes its place)
          if (freeze?.subUnitId && !heldFreeze) setSplitPanes(state, freeze.subUnitId, null)
          // Recording from the mutation (not the ribbon handler) keeps the
          // journal in step with Univer's undo/redo of the freeze.
          if (freeze?.subUnitId && !isSheetRemoved(state.editJournal, freeze.subUnitId)) {
            const frozenRows = Math.max(0, freeze.ySplit ?? 0)
            const frozenColumns = Math.max(0, freeze.xSplit ?? 0)
            recordPageSetup(state.editJournal, freeze.subUnitId, {
              frozenRows,
              frozenColumns,
            })
            setPendingEdits(journalSize(state.editJournal))
            // The streaming eviction guard and the frozen strip loaders read
            // the freeze from the parsed file model, which an in-session
            // freeze never reached — the guard stayed off and the next window
            // advance null-wiped the pinned rows (a frozen top row that
            // "unfroze" after scrolling a streamed workbook — really pinned
            // but blank).
            // Keep the model in step with the mutation (ribbon, AI op,
            // undo/redo alike) and refetch the strips for the new split.
            const sheetMeta = state.file.sheets.find(
              (candidate) => candidate.id === freeze.subUnitId,
            )
            if (sheetMeta) {
              sheetMeta.freeze =
                frozenRows === 0 && frozenColumns === 0 ? null : { frozenRows, frozenColumns }
              state.frozenStripKeys.delete(freeze.subUnitId)
              state.frozenRowStripKeys.delete(freeze.subUnitId)
              const frozenSheet = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()
              if (frozenSheet?.getSheetId() === freeze.subUnitId) {
                void loadVisibleRange(runtime, lazyWorkbookRef, frozenSheet, setMessage)
              }
            }
          }
          return
        }
        if (event.id === TOGGLE_GRIDLINES_MUTATION) {
          const gridlines = event.params as
            { subUnitId?: string; showGridlines?: number } | undefined
          if (
            gridlines?.subUnitId &&
            gridlines.showGridlines !== undefined &&
            !isSheetRemoved(state.editJournal, gridlines.subUnitId)
          ) {
            recordPageSetup(state.editJournal, gridlines.subUnitId, {
              showGridlines: gridlines.showGridlines === 1,
            })
            setPendingEdits(journalSize(state.editJournal))
          }
          return
        }
        if (event.id === SET_RIGHT_TO_LEFT_MUTATION) {
          // Journaling from the mutation (not the ribbon handler) keeps the
          // save in step with Univer's own undo/redo of the direction flip;
          // the rebuild also re-runs the mirrored viewport anchors, which
          // undo/redo dispatches without the command's render side effects.
          const rtl = event.params as { subUnitId?: string; rightToLeft?: number } | undefined
          if (
            rtl?.subUnitId &&
            rtl.rightToLeft !== undefined &&
            !isSheetRemoved(state.editJournal, rtl.subUnitId)
          ) {
            recordPageSetup(state.editJournal, rtl.subUnitId, {
              rightToLeft: rtl.rightToLeft === 1,
            })
            setPendingEdits(journalSize(state.editJournal))
          }
          refreshSheetRender(runtime)
          return
        }
        if (event.id === SET_ZOOM_OPERATION || event.id === SET_ZOOM_COMMAND) {
          // Excel persists the normal-view zoom in the file; without this the
          // save keeps the stored zoom and the post-save session reload snaps
          // the view back to it.
          const zoom = event.params as { subUnitId?: string; zoomRatio?: number } | undefined
          if (
            zoom?.subUnitId &&
            typeof zoom.zoomRatio === 'number' &&
            Number.isFinite(zoom.zoomRatio) &&
            !isSheetRemoved(state.editJournal, zoom.subUnitId)
          ) {
            recordPageSetup(state.editJournal, zoom.subUnitId, {
              // the percent the user sees, which is Excel's (zoom-range.ts)
              zoomScale: percentFromRatio(zoom.zoomRatio),
            })
            setPendingEdits(journalSize(state.editJournal))
          }
          return
        }
        if (event.id === REORDER_RANGE_MUTATION) {
          if (params.range) {
            journalRangeSnapshot(runtime, state, params.subUnitId, params.range, params.order)
            // Sorted cells feed charts too, same as value mutations.
            queueChartDataSync(params.subUnitId, params.range)
            setPendingEdits(journalSize(state.editJournal))
          }
          return
        }
        if (rowColumn || event.id === MOVE_ROWS_MUTATION) {
          let structuralOp: StructuralJournalOp
          if (rowColumn) {
            const range = params.range
            if (!range) return
            const index = rowColumn.axis === 'row' ? range.startRow : range.startColumn
            const count =
              rowColumn.axis === 'row'
                ? range.endRow - range.startRow + 1
                : range.endColumn - range.startColumn + 1
            if (count <= 0) return
            structuralOp = { kind: rowColumn.kind, index, count }
          } else {
            const move = event.params as { sourceRange?: IRange; targetRange?: IRange } | undefined
            if (!move?.sourceRange || !move.targetRange) return
            const index = move.sourceRange.startRow
            const count = move.sourceRange.endRow - move.sourceRange.startRow + 1
            const before = move.targetRange.startRow
            if (count <= 0 || (before >= index && before <= index + count)) return
            structuralOp = { kind: 'move-rows', index, count, before }
          }
          const structuralSheetId = params.subUnitId
          // Refs are matched by live sheet name (they follow renames).
          const structuralSheetName =
            runtime.univerAPI
              .getActiveWorkbook()
              ?.getSheetBySheetId(structuralSheetId)
              ?.getSheetName() ??
            state.file.sheets.find((sheet) => sheet.id === structuralSheetId)?.name
          // Undo of a filled insert (see below) must still cancel the insert:
          // drop the fill op so the inverse remove meets the insert itself.
          if (rowColumn && rowColumn.kind.startsWith('remove')) {
            const ops = state.editJournal.structuralOps.get(structuralSheetId)
            const fill = ops?.[ops.length - 1]
            const insert = ops?.[ops.length - 2]
            const rows = rowColumn.axis === 'row'
            if (
              fill &&
              insert &&
              'level' in fill &&
              fill.kind === (rows ? 'set-rows-outline' : 'set-cols-outline') &&
              'index' in insert &&
              insert.kind === (rows ? 'insert-rows' : 'insert-cols') &&
              insert.index === structuralOp.index &&
              insert.count === structuralOp.count &&
              fill.start === structuralOp.index &&
              fill.end === structuralOp.index + structuralOp.count - 1
            ) {
              ops.pop()
            }
          }
          recordStructuralOp(
            state.editJournal,
            structuralSheetId,
            structuralOp,
            structuralSheetName,
          )
          if (structuralOp.kind === 'move-rows') {
            const outline = sheetOutline(state, structuralSheetId)
            moveOutlineEntries(
              outline.rows,
              structuralOp.index,
              structuralOp.count,
              structuralOp.before,
            )
            outline.version += 1
          }
          if (rowColumn) {
            const outline = sheetOutline(state, structuralSheetId)
            const filled = shiftOutlineEntries(
              rowColumn.axis === 'row' ? outline.rows : outline.cols,
              structuralOp.index,
              rowColumn.kind.startsWith('insert') ? structuralOp.count : -structuralOp.count,
            )
            if (filled > 0) {
              recordStructuralOp(state.editJournal, structuralSheetId, {
                kind: rowColumn.axis === 'row' ? 'set-rows-outline' : 'set-cols-outline',
                start: structuralOp.index,
                end: structuralOp.index + structuralOp.count - 1,
                level: filled,
              })
            }
            outline.version += 1
          }
          threadStore.applyStructuralOp(structuralSheetId, structuralOp)
          // File visuals shift on-screen too (the save shifts the file's own
          // anchors and c:f refs independently); keeping the in-memory copy in
          // the new space keeps the preview and the live data sync honest.
          state.file.visuals.forEach((visual, at) => {
            state.file.visuals[at] = shiftVisualForStructuralOp(
              visual,
              structuralSheetId,
              structuralSheetName,
              structuralOp,
            )
          })
          refreshLazyVisuals(state)
          // Allow-edit ranges are kept in screen space; the page-break
          // overlay's boundaries moved with the rows/columns too.
          const protectedRanges = state.sheetProtectedRanges.get(structuralSheetId)
          if (protectedRanges && protectedRanges.length > 0) {
            state.sheetProtectedRanges.set(
              structuralSheetId,
              mapProtectedRanges(protectedRanges, [structuralOp]),
            )
          }
          if (pageBreakLayersRef.current.has(structuralSheetId)) {
            installPageBreakLayers(structuralSheetId)
          }
          // Print-area markers anchor to cell indices; inserts/deletes above
          // or left of the area move it in the file's coordinates, so
          // re-resolve. Inactive sheets refresh on their ActiveSheetChanged.
          if (
            printAreaLayersRef.current.has(structuralSheetId) &&
            structuralSheetId ===
              runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
          ) {
            installPrintAreaMarkers(structuralSheetId)
          }
          // Univer shifted its installed cells itself, but the loaded-range
          // bookkeeping and frozen strip are now stale — refetch the viewport
          // through the updated coordinate mapping. Moves are exempt: they
          // are gated to fully loaded sheets, and the refetch would re-install
          // cells through undoable commands, burying the move's undo entry.
          if (structuralOp.kind !== 'move-rows') {
            state.loadedRanges.delete(params.subUnitId)
            state.frozenStripKeys.delete(params.subUnitId)
            state.frozenRowStripKeys.delete(params.subUnitId)
          }
          // Pinned closure values shift with the model; pinned formulas are
          // dropped — Univer rewrote their references in the model, so a
          // stale snapshot must not be re-applied after eviction.
          const pinnedClosure = state.closure.pinned.get(params.subUnitId)
          if (pinnedClosure && 'index' in structuralOp) {
            const shifted = shiftPinnedCells(pinnedClosure, structuralOp)
            for (const [key, cell] of [...shifted]) {
              if (cell.f !== undefined) shifted.delete(key)
            }
            state.closure.pinned.set(params.subUnitId, shifted)
          }
          // The recalc fallback reads the on-disk file; structural edits
          // desync every coordinate, so its overlays must not re-apply.
          state.recalc.overlay.clear()
          state.recalc.externalOverlay.clear()
          state.recalc.formulaCells.clear()
          const activeSheet = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()
          if (activeSheet?.getSheetId() === params.subUnitId) {
            void loadVisibleRange(runtime, lazyWorkbookRef, activeSheet, setMessage)
          }
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        if (merge) {
          for (const range of params.ranges ?? []) {
            if (range.endRow < range.startRow || range.endColumn < range.startColumn) continue
            if (
              merge === 'merge-cells' &&
              range.endRow === range.startRow &&
              range.endColumn === range.startColumn
            ) {
              continue
            }
            recordStructuralOp(state.editJournal, params.subUnitId, {
              kind: merge,
              range: {
                startRow: range.startRow,
                endRow: range.endRow,
                startColumn: range.startColumn,
                endColumn: range.endColumn,
              },
            })
          }
          setPendingEdits(journalSize(state.editJournal))
          return
        }
        // Copy-sheet batches a large source's cellData into follow-up chunk
        // mutations; the save clones the worksheet part, so journaling them
        // as edits would duplicate (and re-encode) content the clone covers.
        // A >20k-cell paste (and its undo/redo) splits into chunks with the
        // same flag but runs them as plain mutations; copy-sheet's real local
        // pass is the idle re-run, which carries onlyLocal.
        const chunkOptions = event.options as { onlyLocal?: boolean } | undefined
        if (
          (event.params as { __splitChunk__?: boolean } | undefined)?.__splitChunk__ &&
          chunkOptions?.onlyLocal
        ) {
          return
        }
        const recorded =
          event.id === SET_NUMFMT_MUTATION
            ? recordSetNumfmt(state.editJournal, params.subUnitId, params)
            : event.id === REMOVE_NUMFMT_MUTATION
              ? recordRemoveNumfmt(state.editJournal, params.subUnitId, params)
              : recordSetRangeValues(
                  state.editJournal,
                  params.subUnitId,
                  params.cellValue,
                  sharedFormulaResolverFor(runtime, params.subUnitId),
                )
        if (recorded.length === 0) return
        setPendingEdits(journalSize(state.editJournal))
        const contentEdited = recorded.some(
          (entry) => entry.hasValue || entry.formula !== undefined,
        )
        if (contentEdited) {
          const valueEntries = recorded.filter(
            (entry) => entry.hasValue || entry.formula !== undefined,
          )
          queueChartDataSync(params.subUnitId, {
            startRow: Math.min(...valueEntries.map((entry) => entry.row)),
            endRow: Math.max(...valueEntries.map((entry) => entry.row)),
            startColumn: Math.min(...valueEntries.map((entry) => entry.column)),
            endColumn: Math.max(...valueEntries.map((entry) => entry.column)),
          })
          // Sparkline values read live from the grid — re-render them too.
          if (
            state.editJournal.sparklineAdds.length > 0 ||
            state.file.sheets.some((sheet) => sheet.sparklines.length > 0) ||
            [...(state.deferredSparklines?.values() ?? [])].some((groups) => groups.length > 0)
          ) {
            queueSparklineInstall(
              runtime,
              lazyWorkbookRef,
              sparklineDisposablesRef,
              sparklineTimerRef,
            )
          }
        }
        if (
          !state.formulaMode &&
          contentEdited &&
          formulaClosureStatus(
            state,
            runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId(),
          ) === 'unavailable' &&
          state.recalc.failures < RECALC_MAX_FAILURES
        ) {
          queueFormulaRecalc(runtime, lazyWorkbookRef, setMessage)
        } else if (
          !state.formulaMode &&
          formulaClosureStatus(state, params.subUnitId) !== 'active' &&
          recorded.some((entry) => entry.formula)
        ) {
          setMessage(t('appFormulaRecordedPartial'))
        }
      },
    )
    const structuralDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.BeforeCommandExecute,
      (event) => {
        const state = lazyWorkbookRef.current
        if (journalSuppression.active || !state) return
        if (event.id === SET_RANGE_VALUES_COMMAND || event.id === SET_RANGE_VALUES_MUTATION) {
          // Quadratic array-criteria formulas (distinct-count COUNTIF idioms
          // over 80k+ rows) freeze the main-thread formula engine for
          // minutes; block them at the edit gate. The AI path is rejected
          // earlier with a model-facing message — this covers typing, and the
          // mutation id covers paste/autofill, which apply mutations directly.
          // Engine-derived mutations (result apply, reference rewrites) carry
          // fromFormula and only restate formulas that already passed.
          const options = event.options as { fromFormula?: boolean } | undefined
          if (options?.fromFormula) return
          const params = event.params as
            { subUnitId?: string; value?: unknown; cellValue?: unknown } | undefined
          const formulas = collectCellFormulaTexts(params?.value ?? params?.cellValue)
          if (formulas.length > 0) {
            const subUnitId =
              params?.subUnitId ??
              runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
            const hostName =
              state.file.sheets.find((candidate) => candidate.id === subUnitId)?.name ?? ''
            const costSheets = state.file.sheets.map((candidate) => ({
              name: candidate.name,
              rows: candidate.rowCount,
              columns: candidate.columnCount,
            }))
            if (
              formulas.some(
                (formula) => quadraticFormulaError(formula, hostName, costSheets) !== null,
              )
            ) {
              event.cancel = true
              setMessage(t('appFormulaTooExpensive'))
            }
          }
          return
        }
        if (CF_RULE_COMMAND_PATTERN.test(event.id)) {
          // The Univer panel offers rules base OOXML cannot hold (x14-only
          // icon sets, date-occurring, equal/notEqual average, …); block them
          // here instead of failing the whole save later.
          const rule = (
            event.params as
              | {
                  rule?: { rule?: Record<string, unknown> & { type?: string; config?: unknown } }
                }
              | undefined
          )?.rule?.rule
          if (rule?.type === 'iconSet' && !iconSetSaveable(rule.config)) {
            event.cancel = true
            setMessage(t('appIconSetUnsupported'))
            return
          }
          if (rule && cfRuleUnsaveableReason(rule) !== null) {
            event.cancel = true
            setMessage(t('appCfRuleUnsaveable'))
          }
          return
        }
        if (STRUCTURAL_EDIT_COMMAND_PATTERN.test(event.id)) {
          // Row/column inserts/removals and merges are allowed in every load
          // mode: viewport reads translate screen ↔ file coordinates through
          // the journaled operation stream (view-transform.ts), and the save
          // replays the same stream against the file. Sheets carrying pivot
          // tables are the exception — a shift would desync the baked pivot
          // output from its definition.
          const subUnitId =
            (event.params as { subUnitId?: string } | undefined)?.subUnitId ??
            runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
          const sheet = state.file.sheets.find((candidate) => candidate.id === subUnitId)
          if (sheet && sheet.pivotRanges.length > 0) {
            event.cancel = true
            setMessage(t('appPivotSheetNoStructural'))
            return
          }
          // The save aborts when a formula references only the deleted span;
          // reject the removal up front like the AI path does (#1134). The
          // remove commands act on the selection unless a range is given.
          if (sheet && /^sheet\.command\.remove-(row|col)/.test(event.id)) {
            const uiWorkbook = runtime.univerAPI.getActiveWorkbook()
            const range =
              (event.params as { range?: IRange } | undefined)?.range ??
              uiWorkbook?.getActiveRange()?.getRange()
            if (range && uiWorkbook) {
              const removeOp = event.id.includes('remove-row')
                ? {
                    op: 'delete_rows' as const,
                    sheetId: sheet.id,
                    row: range.startRow + 1,
                    count: range.endRow - range.startRow + 1,
                  }
                : {
                    op: 'delete_cols' as const,
                    sheetId: sheet.id,
                    column: columnLabel(range.startColumn),
                    count: range.endColumn - range.startColumn + 1,
                  }
              if (structuralDeleteFormulaErrorSync(state, uiWorkbook, removeOp)) {
                event.cancel = true
                setMessage(t('appDeleteSpanFormulas'))
                return
              }
            }
          }
          return
        }
        if (
          SORT_COMMAND_PATTERN.test(event.id) ||
          FILTER_COMMAND_PATTERN.test(event.id) ||
          event.id === OPEN_FILTER_PANEL_OPERATION ||
          event.id === MOVE_RANGE_COMMAND ||
          event.id === MOVE_ROWS_COMMAND
        ) {
          const subUnitId =
            (event.params as { subUnitId?: string } | undefined)?.subUnitId ??
            runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
          const isAddedSheet =
            subUnitId !== undefined && state.editJournal.sheets.added.has(subUnitId)
          const isFilter =
            FILTER_COMMAND_PATTERN.test(event.id) || event.id === OPEN_FILTER_PANEL_OPERATION
          // Filtering only hides rows, so it is safe on the complete data
          // even without live formulas — after a full preload it unlocks.
          // The panel itself is also gated: opened mid-stream it builds its
          // by-value counts from whatever happens to be loaded and reports
          // them as the column's content (24 rows of a value
          // whose real count was 125, 2 008 phantom blanks).
          if (isFilter && !isAddedSheet && !state.flags.preloadComplete) {
            event.cancel = true
            // A silent footer note read as "filtering is broken" — raise an
            // explicit offer to fully load instead.
            // Formula-mode workbooks preload automatically at open — the gate
            // only holds during that brief window. Any other running
            // preload (Load all, Print / PDF export) shows the same notice.
            const verdict = fullLoadGate({
              formulaMode: state.formulaMode,
              preloadRunning: state.flags.preloadRunning,
              cellCounts: workbookCellCounts(state.file.sheets),
            })
            if (verdict === 'workbookTooLarge' && subUnitId !== undefined) {
              const workbook = runtime.univerAPI.getActiveWorkbook()
              const worksheet = workbook?.getSheetBySheetId(subUnitId)
              const current = () => lazyWorkbookRef.current === state
              const finish = async () => {
                if (!current()) return
                setPendingEdits(journalSize(state.editJournal))
                if (
                  workbook &&
                  worksheet &&
                  workbook.getActiveSheet()?.getSheetId() === subUnitId
                ) {
                  const range = filterModelFor(runtime, worksheet)?.getRange()
                  const anchor = getScrollAnchor(workbook, worksheet)
                  const column = anchor?.column ?? 0
                  if (range && anchor?.row !== range.startRow) {
                    worksheet.scrollToCell(range.startRow, column)
                  }
                  await loadVisibleRange(
                    runtime,
                    lazyWorkbookRef,
                    worksheet,
                    setMessage,
                    range ? { row: range.startRow, column } : undefined,
                  )
                }
                if (current()) setMessage(t('appReadyInitial'))
              }
              if (event.id === OPEN_FILTER_PANEL_OPERATION && worksheet) {
                const column = (event.params as { col?: number } | undefined)?.col
                if (typeof column === 'number') {
                  const target = streamedFilterTarget(
                    runtime,
                    state,
                    worksheet,
                    column,
                    async (criteria) => {
                      await setLargeFilterCriteria(
                        runtime,
                        state,
                        worksheet,
                        column,
                        criteria,
                        current,
                      )
                      if (!current()) return
                      await runtime.univerAPI.executeCommand('sheet.operation.close-filter-panel')
                      await finish()
                    },
                  )
                  if (target) prepareLargeFilterPanel(runtime, lazyWorkbookRef, target)
                }
              }
              const action = worksheet ? largeFilterAction(event.id, event.params, worksheet) : null
              if (!action) {
                event.cancel = false
                return
              }
              setMessage(t('appLargeFilterApplying'))
              void action(runtime, state, current)
                .then(finish)
                .catch((error: unknown) => setMessage(String(error)))
              return
            }
            if (verdict === 'loading') {
              // The footer note alone read as "filtering is broken" (a user
              // clicked Filter during the silent print load and saw nothing
              // happen) — surface it where the click landed too.
              setMessage(t('appFullLoadRunning'))
              showToast(t('appFullLoadRunning'), 'info')
            } else setFullLoadPrompt(verdict === 'offerFullLoad' ? 'ask' : 'tooLarge')
            return
          }
          if (!isFilter) {
            // move-rows journals as a structural op, not a cell snapshot
            const ranges =
              event.id === MOVE_ROWS_COMMAND
                ? []
                : reorderCommandRanges(
                    event.id,
                    event.params,
                    runtime.univerAPI.getActiveWorkbook()?.getActiveRange()?.getRange(),
                    subUnitId === undefined ? null : lazySheetScreenExtent(state, subUnitId),
                  )
            const verdict = reorderGate({
              formulaMode: state.formulaMode,
              preloadComplete: state.flags.preloadComplete,
              preloadRunning: state.flags.preloadRunning,
              isAddedSheet,
              cellCounts: workbookCellCounts(state.file.sheets),
              rangeCells: largestRangeCells(ranges),
              rangeHasStreamedFormulas: () =>
                subUnitId !== undefined && rangeHasStreamedFormulas(state, subUnitId, ranges),
            })
            if (verdict !== 'allow') {
              event.cancel = true
              if (verdict === 'loading') {
                setMessage(t('appFullLoadRunning'))
                showToast(t('appFullLoadRunning'), 'info')
              } else if (verdict === 'offerFullLoad') setFullLoadPrompt('ask')
              else if (verdict === 'workbookTooLarge') {
                if (event.id === MOVE_RANGE_COMMAND && ranges[0]?.rangeType === RANGE_TYPE.COLUMN) {
                  // A full-column selection border can start a drag-move
                  // next to the header's resize handle. Keep a move blocked
                  // without putting a full-load dialog over the grid.
                  const message = t('appMoveRowsColsUnsaved')
                  setMessage(message)
                  showToast(message, 'info')
                } else setFullLoadPrompt('tooLarge')
              } else if (verdict === 'valueModeFormulas') setMessage(t('appSortValueModeFormulas'))
              else setMessage(t('appSortRangeTooLarge'))
              return
            }
          }
          if (
            (event.id === MOVE_RANGE_COMMAND || event.id === MOVE_ROWS_COMMAND) &&
            state.file.sheets.find((candidate) => candidate.id === subUnitId)?.pivotRanges.length
          ) {
            event.cancel = true
            setMessage(t('appPivotSheetNoMove'))
            return
          }
          return
        }
        if (event.id === AUTO_FILL_COMMAND && !state.flags.preloadComplete) {
          const target = (event.params as { targetRange?: IRange } | undefined)?.targetRange
          const subUnitId =
            (event.params as { subUnitId?: string } | undefined)?.subUnitId ??
            runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
          const sheet = state.file.sheets.find((candidate) => candidate.id === subUnitId)
          const loaded = subUnitId === undefined ? undefined : state.loadedRanges.get(subUnitId)
          const ops =
            subUnitId === undefined ? [] : (state.editJournal.structuralOps.get(subUnitId) ?? [])
          const beyondRow = sheet === undefined ? 0 : sheet.rowCount + netAxisDelta(ops, 'row')
          const beyondColumn =
            sheet === undefined ? 0 : sheet.columnCount + netAxisDelta(ops, 'column')
          const covered =
            target !== undefined &&
            (target.startRow >= beyondRow ||
              target.startColumn >= beyondColumn ||
              (loaded !== undefined &&
                target.startRow >= loaded.startRow &&
                target.endRow <= loaded.endRow &&
                target.startColumn >= loaded.startColumn &&
                target.endColumn <= loaded.endColumn))
          if (!covered) {
            event.cancel = true
            setMessage(t('appAutofillStreaming'))
          }
          return
        }
        if (DV_EDIT_COMMAND_PATTERN.test(event.id)) {
          const subUnitId =
            (event.params as { subUnitId?: string } | undefined)?.subUnitId ??
            runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
          const isAddedSheet =
            subUnitId !== undefined && state.editJournal.sheets.added.has(subUnitId)
          // The save rewrites the whole section from Univer's model, so the
          // file's own rules must be in the model before any edit.
          if (!isAddedSheet && (subUnitId === undefined || !state.appliedDvSheets.has(subUnitId))) {
            event.cancel = true
            setMessage(t('appDvNeedsIndexed'))
          }
          return
        }
        if (STRUCTURE_LOCK_COMMANDS.has(event.id) && workbookStructureLocked(state)) {
          event.cancel = true
          setMessage(t('appWorkbookStructureLocked'))
          return
        }
        if (event.id === COPY_SHEET_COMMAND) {
          const subUnitId =
            (event.params as { subUnitId?: string } | undefined)?.subUnitId ??
            runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
          const isAddedSheet =
            subUnitId !== undefined && state.editJournal.sheets.added.has(subUnitId)
          // The Univer-side copy clones only the resident window of a
          // streamed source; the insert-sheet handler below aliases the copy
          // to its source so the rest streams in like any other sheet.
          const sheet = subUnitId === undefined ? undefined : lazySheetMeta(state, subUnitId)
          if (sheet && sheet.pivotRanges.length > 0) {
            event.cancel = true
            setMessage(t('appPivotSheetNoDuplicate'))
            return
          }
          // The save clones the worksheet part and fails closed on
          // sheet-scoped defined names — reject before the copy so the user
          // never sees Duplicate succeed and ⌘S fail. The sidecar flag covers
          // hidden and _xlnm.* built-ins the modeled definedNames omit
          // entirely; the scan remains as the older-sidecar fallback.
          const sourceIndex = state.file.sheets.findIndex((candidate) => candidate.id === sheet?.id)
          const scopedNames =
            sheet?.hasScopedDefinedNames ??
            (sourceIndex >= 0 &&
              (state.file.definedNames ?? []).some((name) => name.sheetIndex === sourceIndex))
          if (!isAddedSheet && scopedNames) {
            event.cancel = true
            setMessage(t('appDuplicateScopedNames'))
            return
          }
          if (subUnitId !== undefined) pendingCopySource = subUnitId
          return
        }
        if (BLOCKED_COMMAND_PATTERN.test(event.id)) {
          event.cancel = true
          setMessage(t('appMoveRowsColsUnsaved'))
        }
      },
    )
    // File-menu accelerators (⌘O/⌘S/⇧⌘S) arrive from the main process.
    const unsubscribeMenu =
      window.desktopApi?.onMenuAction((action) => menuActionRef.current(action)) ??
      (() => undefined)
    // Close guard chose Save: run the journal save and report the outcome.
    const unsubscribeCloseSave =
      window.desktopApi?.onCloseSaveRequest?.(() => void closeSaveRef.current()) ??
      (() => undefined)
    const gridHost = document.getElementById('univer-container')
    const disposePictureTransfer = gridHost
      ? installPictureTransfer(gridHost, {
          isCellEditing: () => editingCellRef.current,
          cellAtPoint: (x, y) => cellAtClientPoint(runtime, x, y),
          insert: (file, anchor) => handleInsertPictureFile(visualContext(), file, anchor),
        })
      : () => undefined
    // Double-click on a cell picture opens the viewer instead of the editor.
    const openCellImagePreview = (row: number, column: number): boolean => {
      const state = lazyWorkbookRef.current
      const worksheet = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()
      if (!state || !worksheet) return false
      const sheetId = worksheet.getSheetId()
      const session = cellImageAddAt(state.editJournal, sheetId, row, column)
      if (session) {
        setViewImage(session.dataUrl)
        return true
      }
      const fileImage = fileCellImageAt(
        state.editJournal,
        sheetId,
        state.file.sheets.find((sheet) => sheet.id === sheetId)?.cellImages ?? [],
        row,
        column,
      )
      if (!fileImage) return false
      void window.desktopApi
        .readWorkbookMedia({ sessionId: state.file.sessionId, visualId: fileImage.id })
        .then(async (media) => {
          const next = await workbookMediaDataUrl(media)
          if (next) setViewImage(next)
        })
        .catch((reason: unknown) => {
          console.warn(`cell picture preview unavailable (${fileImage.id})`, reason)
        })
      return true
    }
    const cellImageEditGuard = installCellImageEditGuard(runtime, (row, column) => {
      const state = lazyWorkbookRef.current
      const sheetId = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
      if (!state || !sheetId) return false
      return (
        cellImageAddAt(state.editJournal, sheetId, row, column) !== undefined ||
        fileCellImageAt(
          state.editJournal,
          sheetId,
          state.file.sheets.find((sheet) => sheet.id === sheetId)?.cellImages ?? [],
          row,
          column,
        ) !== undefined
      )
    })
    const disposeCellImagePreview = gridHost
      ? installCellImagePreview(gridHost, {
          isCellEditing: () => editingCellRef.current,
          cellAtPoint: (x, y) => cellAtClientPoint(runtime, x, y),
          openPreview: openCellImagePreview,
        })
      : () => undefined
    const disposeWheelZoom = gridHost
      ? installWheelZoomSteps(gridHost, {
          isCellEditing: () => editingCellRef.current,
          // the steps run on the percent the user sees (zoom-range.ts), not
          // rounded, so a continuous pinch keeps its fraction of a percent
          getZoom: () => {
            const ratio = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getZoom()
            return ratio === undefined ? undefined : ratio / SHEET_ZOOM_BASE
          },
          setZoom: (zoom) => void applyZoom(zoom * 100),
          // Univer's own pinch stops at the ratio limits of its facade, 0.1-4:
          // 10-400% only where 100% draws at 1.0
          continuousZoom: SHEET_ZOOM_BASE !== 1,
        })
      : () => undefined
    let selectionAskRaf: number | null = null
    let selectionAskSettleRaf: number | null = null
    let selectionAskSettling = false
    const activeRangeKey = (): string | null => {
      try {
        const range = runtime.univerAPI.getActiveWorkbook()?.getActiveRange()?.getRange()
        return range
          ? `${range.startRow}:${range.startColumn}:${range.endRow}:${range.endColumn}`
          : null
      } catch {
        return null
      }
    }
    const onSelectionPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0 || gridHost?.classList.contains('sheet-shape-drawing')) return
      setAiSelectionAskAnchor(null)
      selectionDragRef.current = {
        start: { x: event.clientX, y: event.clientY },
        initialRangeKey: activeRangeKey(),
        dragged: false,
        selectionChanged: false,
      }
    }
    const onSelectionPointerMove = (event: PointerEvent): void => {
      const gesture = selectionDragRef.current
      if (!gesture || gesture.dragged) return
      gesture.dragged = isSelectionDrag(gesture.start, { x: event.clientX, y: event.clientY })
    }
    const finishSelectionPointer = (event: PointerEvent): void => {
      const gesture = selectionDragRef.current
      selectionDragRef.current = null
      if (!gesture?.dragged || event.type === 'pointercancel') return
      const pointer = { x: event.clientX, y: event.clientY }
      selectionAskSettling = true
      if (selectionAskRaf !== null) cancelAnimationFrame(selectionAskRaf)
      selectionAskRaf = requestAnimationFrame(() => {
        selectionAskRaf = null
        if (editingCellRef.current || !gridHost) {
          selectionAskSettling = false
          return
        }
        try {
          const bounds = runtime.univerAPI.getActiveWorkbook()?.getActiveRange()?.getRange()
          if (
            !bounds ||
            (bounds.endRow === bounds.startRow && bounds.endColumn === bounds.startColumn)
          ) {
            setAiSelectionAskAnchor(null)
            return
          }
          const finalRangeKey = activeRangeKey()
          if (!gesture.selectionChanged && finalRangeKey === gesture.initialRangeKey) return
          const viewport = gridHost.getBoundingClientRect()
          setAiSelectionAskAnchor({
            pointer,
            bounds: {
              left: viewport.left,
              top: viewport.top,
              right: viewport.right,
              bottom: viewport.bottom,
            },
          })
        } catch {
          setAiSelectionAskAnchor(null)
        } finally {
          if (selectionAskSettleRaf !== null) cancelAnimationFrame(selectionAskSettleRaf)
          selectionAskSettleRaf = requestAnimationFrame(() => {
            selectionAskSettleRaf = null
            selectionAskSettling = false
          })
        }
      })
    }
    const cancelSelectionPointer = (): void => {
      if (!selectionDragRef.current) return
      selectionDragRef.current = null
      setAiSelectionAskAnchor(null)
    }
    gridHost?.addEventListener('pointerdown', onSelectionPointerDown, true)
    window.addEventListener('pointermove', onSelectionPointerMove, true)
    window.addEventListener('pointerup', finishSelectionPointer, true)
    window.addEventListener('pointercancel', finishSelectionPointer, true)
    window.addEventListener('blur', cancelSelectionPointer)
    const selectionDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.SelectionChanged,
      () => {
        if (selectionDragRef.current) selectionDragRef.current.selectionChanged = true
        else if (!selectionAskSettling) setAiSelectionAskAnchor(null)
        refreshSelectionFormatRef.current()
        // A grid click ends any floating-visual selection.
        clearVisualSelection()
      },
    )
    // Style edits (ribbon, dialog, undo/redo, AI apply) all land as these
    // mutations; re-reading the selection keeps the ribbon echo current.
    const formatEchoDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.CommandExecuted,
      ({ id }) => {
        if (
          id === SET_RANGE_VALUES_MUTATION ||
          id === SET_NUMFMT_MUTATION ||
          id === REMOVE_NUMFMT_MUTATION
        ) {
          refreshSelectionFormatRef.current()
        }
      },
    )
    const clickDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.CellClicked,
      ({ worksheet, row, column }) => {
        const state = lazyWorkbookRef.current
        if (!state) return
        // A journaled link edit (set, changed, or removed) wins over the
        // file's streamed target.
        const journaled = hyperlinkEditAt(state.editJournal, worksheet.getSheetId(), row, column)
        const target =
          journaled !== undefined
            ? journaled
            : state.hyperlinkTargets.get(worksheet.getSheetId())?.get(`${row}:${column}`)
        if (target?.startsWith('http')) {
          void window.desktopApi.openExternal(target)
        } else if (target?.startsWith('#')) {
          navigateToAnchor(runtime, target.slice(1), setMessage)
        }
      },
    )
    // Track "any cell has content" for the ribbon's AI action buttons.
    // Mutations fire in bursts (paste, AI plans), so recompute on a short
    // trailing debounce; the scan itself early-exits on the first value.
    let contentTimer: ReturnType<typeof setTimeout> | null = null
    const contentDisposable = runtime.univerAPI.addEvent(
      runtime.univerAPI.Event.CommandExecuted,
      (event) => {
        if (!event.id.includes('mutation')) return
        if (contentTimer) clearTimeout(contentTimer)
        contentTimer = setTimeout(recomputeSheetContent, 200)
      },
    )
    return () => {
      unsubscribeMenu()
      unsubscribeCloseSave()
      offThemeChanged?.()
      offDocThemeChanged?.()
      offAuthorChanged?.()
      undoRedoSub.unsubscribe()
      findRevealDispose()
      gridGrowthDispose()
      split.dispose()
      splitRef.current = null
      virtualScrollbarDispose()
      floatClipDispose()
      canvasResizeDispose()
      editorScrollFollow.dispose()
      cellModeDispose()
      wrapMeasureDisposable.dispose()
      prefersDark.removeEventListener('change', applyUniverDark)
      dateTextDisposable.dispose()
      filteredCopyDisposable.dispose()
      sortFormulaRefsDisposable.dispose()
      cellImageClearDisposable.dispose()
      tsvClipboardDisposable.dispose()
      formulaViewDisposable.dispose()
      formulaTextDisposable.dispose()
      numberSeparatorsDisposable.dispose()
      stopDisplayRepaint()
      dayFirstDateDisposable.dispose()
      leadingSignFormulaDisposable.dispose()
      graphemeDeleteDisposable.dispose()
      formulaBarAutosizeDisposable.dispose()
      formulaBarSurfaceDisposable.dispose()
      fxButtonDisposable.dispose()
      pickRelayDisposable.dispose()
      cachedValueDisposable.dispose()
      formulaNewlineDisposable.dispose()
      functionProbeDisposable.dispose()
      numberFormatFixDisposable.dispose()
      errorAlignDisposable.dispose()
      cellFilenameDisposable.dispose()
      rateFallbackDisposable.dispose()
      lookupVectorDisposable.dispose()
      ifsEmptySetDisposable.dispose()
      excel365AggregatorsDisposable.dispose()
      excel365Disposable.dispose()
      localeCoercionDisposable.dispose()
      criteriaCompareCacheDisposable.dispose()
      formulaLexerFixDisposable.dispose()
      sheetRenameFixDisposable.dispose()
      selectionWrapGuardDisposable.dispose()
      arrowCollapseDisposable.dispose()
      sheetProtectionDisposable.dispose()
      previewPermissionSub.unsubscribe()
      const currentWorkbook = runtime.univerAPI.getActiveWorkbook()
      if (currentWorkbook && previewLock.current === currentWorkbook.getId()) {
        setProgressivePreviewEditable(runtime, currentWorkbook, true)
        previewLock.current = null
      }
      streamedColumnWidthDisposable.dispose()
      ctrlDragFillDisposable.dispose()
      redactMenuDisposable.dispose()
      contextSubmenuReopenDisposable.dispose()
      contextSubmenuSwitchDisposable.dispose()
      multiRowAutofitDisposable.dispose()
      cellContextMenuDisposable.dispose()
      cfFormulaFoldDisposable.dispose()
      cfDisplayKeyDisposable.dispose()
      nullResultDisposable.dispose()
      copyMaterializeDisposable.dispose()
      statusBarFileStatsDisposable.dispose()
      dataValidationChromeDisposable.dispose()
      dataValidationMarkerDisposable.dispose()
      threadedCommentDisposable.dispose()
      notePopupCardDisposable.dispose()
      threadStore.onChange = null
      ruleDetailDisposable()
      lazyFindDisposable.dispose()
      replaceAutoSearchDisposable.dispose()
      crossHighlightRef.current?.dispose()
      crossHighlightRef.current = null
      headerEcho.dispose()
      outlineGutterRef.current?.dispose()
      outlineGutterRef.current = null
      scrollDisposable.dispose()
      zoomDisposable.dispose()
      editStartDisposable.dispose()
      editEndDisposable.dispose()
      sheetDisposable.dispose()
      editDisposable.dispose()
      calcEndDisposable.dispose()
      journalDisposable.dispose()
      structuralDisposable.dispose()
      selectionDisposable.dispose()
      formatEchoDisposable.dispose()
      clickDisposable.dispose()
      if (contentTimer) clearTimeout(contentTimer)
      contentDisposable.dispose()
      disposePictureTransfer()
      disposeCellImagePreview()
      cellImageEditGuard.dispose()
      disposeWheelZoom()
      gridHost?.removeEventListener('pointerdown', onSelectionPointerDown, true)
      window.removeEventListener('pointermove', onSelectionPointerMove, true)
      window.removeEventListener('pointerup', finishSelectionPointer, true)
      window.removeEventListener('pointercancel', finishSelectionPointer, true)
      window.removeEventListener('blur', cancelSelectionPointer)
      if (selectionAskRaf !== null) cancelAnimationFrame(selectionAskRaf)
      if (selectionAskSettleRaf !== null) cancelAnimationFrame(selectionAskSettleRaf)
      if (visualInstallTimerRef.current) clearTimeout(visualInstallTimerRef.current)
      disposeVisuals(visualDisposablesRef.current)
      visualViewportKeyRef.current = ''
      const lazyState = lazyWorkbookRef.current
      lazyWorkbookRef.current = null
      clearLazyState(lazyState)
      if (lazyState) {
        void window.desktopApi.closeWorkbook(lazyState.file.sessionId)
      }
      runtime.univer.dispose()
      univerRef.current = null
    }
  }, [])

  // Canvas render state lives outside React; mirror the toggle into it.
  useEffect(() => {
    crossHighlightRef.current?.setVisible(crossHighlightVisible)
  }, [crossHighlightVisible])

  function handleSend(
    overrideInstruction?: string,
    overrideAttachments?: readonly AttachmentMeta[],
    retryIndex?: number,
  ): void {
    activeHandle?.send(overrideInstruction, overrideAttachments, retryIndex)
  }

  /// AI edits on imported workbooks preview against the live sheet, then
  /// apply through Univer commands so they enter the edit journal exactly
  /// like manual edits (and save with ⌘S).

  /// A generated workbook shouldn't keep the pristine default sheet: when an
  /// AI plan adds its own sheet(s) and never touches Sheet1, drop the empty
  /// leftover so the first sheet the user sees is the generated one.
  /// Returns the post-prune revision, or null when nothing was pruned.
  function pruneEmptyDefaultSheet(plan: ChangePlan): number | null {
    const addedSheet = plan.structuralChanges.some((change) => change.op.op === 'add_sheet')
    if (!addedSheet) return null
    const snapshot = adapterRef.current.getSnapshot()
    if (snapshot.sheets.length < 2) return null
    const defaultSheet = snapshot.sheets.find((sheet) => sheet.id === 'sheet-1')
    if (!defaultSheet || defaultSheet.name !== 'Sheet1') return null
    if (Object.keys(defaultSheet.cells).length > 0) return null
    if ((defaultSheet.visuals?.length ?? 0) > 0) return null
    const touched =
      plan.cellChanges.some((change) => change.sheetId === 'sheet-1') ||
      plan.formatChanges.some((change) => change.sheetId === 'sheet-1') ||
      plan.sheetRenames.some((rename) => rename.sheetId === 'sheet-1') ||
      plan.structuralChanges.some(
        (change) => 'sheetId' in change.op && change.op.sheetId === 'sheet-1',
      )
    if (touched) return null
    try {
      const prunePlan = adapterRef.current.plan({
        dslVersion: 1,
        transactionId: `prune-default-sheet-${crypto.randomUUID()}`,
        baseRevision: snapshot.revision,
        summary: 'Remove the empty default sheet',
        operations: [{ op: 'delete_sheet', sheetId: 'sheet-1' }],
      })
      return adapterRef.current.apply(prunePlan).revision
    } catch {
      // Best-effort cleanup: keep the empty sheet if the delete is rejected.
      return null
    }
  }

  /// Demo-mode counterpart of queueVisualInstall: charts live in the adapter
  /// snapshot, so every grid rebuild (Apply/undo) and sheet switch re-installs
  /// them from there.
  function queueDemoVisualInstall(runtime: UniverRuntime): void {
    if (demoVisualInstallTimerRef.current) clearTimeout(demoVisualInstallTimerRef.current)
    demoVisualInstallTimerRef.current = setTimeout(function install() {
      demoVisualInstallTimerRef.current = null
      if (lazyWorkbookRef.current) return
      // Fire-time rendered sheet — an enqueue-time snapshot can go stale
      // while the timer pends and would leave stale floats painted.
      const sheetId = resolveRenderedSheetId(runtime)
      if (!sheetId) return
      if (isVisualDragActive()) {
        demoVisualInstallTimerRef.current = setTimeout(install, 100)
        return
      }
      disposeVisuals(demoVisualDisposablesRef.current)
      const visuals = adapterRef.current
        .getSnapshot()
        .sheets.flatMap((sheet) => sheet.visuals ?? [])
      demoVisualDisposablesRef.current =
        visuals.length === 0
          ? []
          : installWorkbookVisuals(
              runtime,
              { sessionId: 'demo-workbook', visuals },
              sheetId,
              {
                edits: EMPTY_CHART_EDITS,
                onEdit: (editKey, edit) => chartEditRef.current(editKey, edit),
                readVector: (editKey, range) => chartVectorRef.current(editKey, range),
              },
              { onEdit: (visualId, changes) => shapeEditRef.current(visualId, changes) },
            )
    }, 100)
  }

  function queueDemoVisualInstallForActiveSheet(): void {
    const runtime = univerRef.current
    if (runtime) queueDemoVisualInstall(runtime)
  }

  /** Default worksheet names carry no content signal, so they never name the file. */
  const DEFAULT_SHEET_NAME_RE = /^(sheet|工作表|ワークシート|シート)\s*\d*$/i

  /**
   * Sheets' analog of docs' deriveAutoFileName: propose the first AI-named
   * sheet as the Save As dialog's file name for a still-untitled blank draft.
   * The main process no-ops for every other session, so user-chosen names are
   * never touched. No file is renamed — the name lands at first save.
   */
  function proposeSaveAsName(state: LazyWorkbookState): void {
    const candidate = state.file.sheets
      .map((sheet) => sheet.name.trim())
      .find((name) => name.length > 0 && !DEFAULT_SHEET_NAME_RE.test(name))
    if (!candidate) return
    void window.desktopApi.setWorkbookSaveAsName(state.file.sessionId, candidate).catch(() => {
      /* naming is best-effort */
    })
  }

  /**
   * Auto-apply a just-proposed plan without the manual Apply click.
   *
   * All plans (content, format, and structural) commit immediately for a
   * smoother, Google-Sheets-like flow — AI edits share the ribbon's command
   * channel + edit journal, so undo (⌘Z / inline button) covers everything.
   *
   * The CAS/planStillMatches guards inside plan()/handleLazyApply are preserved
   * — auto-apply never bypasses the "workbook changed since preview" check.
   * When apply fails, the preview card stays up as a manual fallback.
   */
  function autoApplySafePlan(plan: ChangePlan): Promise<ApplyOutcome> {
    const opCount =
      plan.cellChanges.length +
      plan.formatChanges.length +
      plan.sheetRenames.length +
      plan.structuralChanges.length
    const state = lazyWorkbookRef.current
    if (state) {
      const undoDepthBefore = undoStackDepth(univerRef.current)
      // Lazy path reads lazyPreviewRef (a ref, already set by the caller) —
      // safe to invoke synchronously right after propose.
      const apply = handleLazyApply(state).then((outcome) => {
        if (outcome.ok) {
          const undoSteps = Math.max(0, undoStackDepth(univerRef.current) - undoDepthBefore)
          // Patch last assistant message with inline undo button.
          patchLastAssistant((entry) => ({
            ...entry,
            autoApplied: {
              opCount: (entry.autoApplied?.opCount ?? 0) + opCount,
              undoSteps: (entry.autoApplied?.undoSteps ?? 0) + undoSteps,
            },
          }))
        } else {
          // No manual-apply entry point: the failure reason is already in the
          // chat/status bar, and the preview card just collapses.
          lazyPreviewRef.current = null
          setPreview(null)
        }
        return outcome
      })
      aiApplyPromisesRef.current.push(apply.then((outcome) => outcome.ok))
      return apply
    }
    // Non-lazy path: apply the passed plan directly (setPreview is async, so we
    // cannot rely on the preview state within the same tick).
    try {
      const receipt = adapterRef.current.apply(plan)
      const prunedRevision = pruneEmptyDefaultSheet(plan)
      // Row/column shifts and new sheets can't be patched cell-by-cell into
      // the existing Univer grid — rebuild the demo workbook from the snapshot.
      if (plan.structuralChanges.length > 0 || prunedRevision !== null) {
        loadSnapshotIntoUniver(
          univerRef.current,
          adapterRef.current.getSnapshot(),
          'new-workbook',
          'Untitled',
        )
        queueDemoVisualInstallForActiveSheet()
      } else {
        // Keep these programmatic writes off Univer's undo stack entirely:
        // on blank workbooks the adapter owns AI-revision history (plans are
        // built and validated against its snapshot), so undo must go through
        // adapter.undo() as one step. A Univer-level undo item would revert
        // the grid but leave the adapter unreverted — the next apply's
        // full-snapshot syncUniver would then resurrect the undone content.
        journalSuppression.active = true
        try {
          syncUniver(univerRef.current, adapterRef.current.getSnapshot())
          const workbook = univerRef.current?.univerAPI.getActiveWorkbook()
          for (const formatChange of plan.formatChanges) {
            const worksheet = workbook?.getSheetBySheetId(formatChange.sheetId)
            if (worksheet)
              applyFormatPatchToRange(worksheet.getRange(formatChange.range), formatChange.format)
          }
        } finally {
          journalSuppression.active = false
        }
        // The CommandExecuted chart↔data sync listener is gated on
        // journalSuppression, so re-queue the sync for the cells this plan
        // actually changed.
        const chartSyncBounds = new Map<string, CellBounds>()
        for (const change of plan.cellChanges) {
          const cell = parseAddress(change.address)
          const bounds = chartSyncBounds.get(change.sheetId)
          if (bounds) {
            bounds.startRow = Math.min(bounds.startRow, cell.row)
            bounds.endRow = Math.max(bounds.endRow, cell.row)
            bounds.startColumn = Math.min(bounds.startColumn, cell.column)
            bounds.endColumn = Math.max(bounds.endColumn, cell.column)
          } else {
            chartSyncBounds.set(change.sheetId, {
              startRow: cell.row,
              endRow: cell.row,
              startColumn: cell.column,
              endColumn: cell.column,
            })
          }
        }
        for (const [sheetId, bounds] of chartSyncBounds) queueChartDataSync(sheetId, bounds)
      }
      const revision = prunedRevision ?? receipt.revision
      setRevision(revision)
      setPreview(null)
      setMessage(t('appAppliedRevision', { revision }))
      // Patch last assistant message to show inline undo button.
      patchLastAssistant((entry) => ({
        ...entry,
        autoApplied: {
          opCount: (entry.autoApplied?.opCount ?? 0) + opCount,
          undoSteps: (entry.autoApplied?.undoSteps ?? 0) + 1,
        },
      }))
      return Promise.resolve({ ok: true })
    } catch (error: unknown) {
      // Fall back to leaving the preview up so the user can Apply manually.
      const reason = error instanceof Error ? error.message : t('appApplyTxFailed')
      setMessage(reason)
      return Promise.resolve({ ok: false, reason })
    }
  }

  const reportFailure = (reason: string): void => {
    // The chat answer already promised the change — surface the failure
    // there too, or it silently never lands on the canvas.
    patchLastAssistant((entry) =>
      entry.text.includes(reason)
        ? entry
        : {
            ...entry,
            text: `${entry.text}\n\n${t('appApplyFailed', { reason })}`,
            isError: true,
          },
    )
  }
  async function handleLazyApply(state: LazyWorkbookState): Promise<ApplyOutcome> {
    const stored = lazyPreviewRef.current
    const runtime = univerRef.current
    if (!stored || !runtime) return { ok: false, reason: t('appApplyTxFailed') }
    if (stored.sessionId !== state.file.sessionId) {
      lazyPreviewRef.current = null
      setPreview(null)
      setMessage(t('appPreviewOtherWorkbook'))
      return { ok: false, reason: t('appPreviewOtherWorkbook') }
    }
    const workbook = runtime.univerAPI.getActiveWorkbook()
    const worksheet = workbook?.getSheetBySheetId(stored.sheetId)
    if (!workbook || !worksheet) {
      lazyPreviewRef.current = null
      setPreview(null)
      setMessage(t('appPreviewSheetGone'))
      return { ok: false, reason: t('appPreviewSheetGone') }
    }
    // Image bytes load BEFORE the drift check and the (synchronous) mutation
    // loop, so a slow disk read can never interleave with edits.
    const imageData = new Map<
      string,
      { dataUrl: string; mediaType: string; width: number; height: number }
    >()
    const notices: string[] = []
    try {
      for (const structural of stored.plan.structuralChanges) {
        if (structural.op.op !== 'add_image' || imageData.has(structural.op.path)) continue
        let dataUrl: string
        let mediaType: string
        if (isSvgRef(structural.op.path)) {
          // rasterized generate_svg graphic — resolved from the session bank,
          // already a PNG data URL (no download)
          const banked = resolveSvgDataUrl(structural.op.path)
          if (!banked) throw new Error(t('appImageNotLoaded', { path: structural.op.path }))
          dataUrl = banked
          mediaType = 'image/png'
        } else if (/^https?:\/\//i.test(structural.op.path)) {
          const fetched = await window.desktopApi.fetchImage(structural.op.path)
          if (!fetched) throw new Error(t('appCannotReadImage'))
          // Trust the bytes, not the Content-Type header the handler echoed
          const sniffed = sniffImageMime(fetched.base64)
          if (!sniffed) {
            throw new Error('The downloaded image is not PNG/JPEG/GIF — pick another image URL.')
          }
          dataUrl = `data:${sniffed};base64,${fetched.base64}`
          mediaType = sniffed
        } else {
          const image = await window.desktopApi.readLocalImage({ path: structural.op.path })
          dataUrl = `data:${image.mediaType};base64,${image.base64}`
          mediaType = image.mediaType
        }
        const size = await measureImage(dataUrl)
        imageData.set(structural.op.path, { dataUrl, mediaType, ...size })
      }
      // Deletion precheck runs up here with the other async prep — the
      // mutation loop below stays synchronous so nothing interleaves with
      // edits, and a failing delete rejects before ANY op has run. Only the
      // batch's FIRST row/column-shifting op is checked: pre-batch formula
      // texts are exact for it, while any later delete sees coordinates an
      // earlier shift already moved (a stale check would false-reject —
      // bugbot); those keep the save-time guard as the backstop. Table
      // row/column deletes are whole-sheet deletes underneath (edit-eval
      // wave 3: a session table's column delete aborted only at ⌘S), so
      // they translate to the same span check.
      const deleteSpanOf = (
        op: (typeof stored.plan.structuralChanges)[number]['op'],
      ):
        | { op: 'delete_rows'; sheetId: string; row: number; count: number }
        | { op: 'delete_cols'; sheetId: string; column: string; count: number }
        | 'shifts'
        | null => {
        if (op.op === 'delete_rows' || op.op === 'delete_cols') return op
        if (op.op === 'delete_table_row' || op.op === 'delete_table_column') {
          const entry = state.editJournal.tableAdds.find(
            (table) =>
              table.sheetId === op.sheetId &&
              table.name.toLowerCase() === op.tableName.toLowerCase(),
          )
          if (!entry) return 'shifts'
          // mirrors applyAiTableRowDelete/applyAiTableColumnDelete addressing
          return op.op === 'delete_table_row'
            ? {
                op: 'delete_rows',
                sheetId: op.sheetId,
                row: entry.area.startRow + op.row + 1,
                count: op.count ?? 1,
              }
            : {
                op: 'delete_cols',
                sheetId: op.sheetId,
                column: columnLabel(entry.area.startColumn + op.column - 1),
                count: op.count ?? 1,
              }
        }
        if (
          op.op === 'insert_rows' ||
          op.op === 'insert_cols' ||
          op.op === 'add_table_row' ||
          op.op === 'add_table_column'
        ) {
          return 'shifts'
        }
        return null
      }
      for (const structural of stored.plan.structuralChanges) {
        const translated = deleteSpanOf(structural.op)
        if (translated === null) continue
        if (translated !== 'shifts') {
          const spanError = await structuralDeleteFormulaError(state, workbook, translated)
          if (spanError) throw new Error(spanError)
        }
        break
      }
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : t('appCannotReadImage')
      setMessage(reason)
      patchLastAssistant((entry) => ({
        ...entry,
        text: `${entry.text}\n\n${t('appApplyFailed', { reason })}`,
        isError: true,
      }))
      return { ok: false, reason }
    }
    if (lazyPreviewRef.current !== stored || lazyWorkbookRef.current !== state) {
      return { ok: false, reason: t('appApplyTxFailed') }
    }
    // The reader throws when a planned sheet no longer exists — treat that as
    // drift too (the plan can no longer apply as previewed).
    let stillMatches: boolean
    try {
      stillMatches = planStillMatches(stored.plan, lazyWorkbookCellReader(workbook))
    } catch {
      stillMatches = false
    }
    if (!stillMatches) {
      const reason = t('appWorkbookChangedSincePreview')
      setMessage(reason)
      patchLastAssistant((entry) => ({
        ...entry,
        text: `${entry.text}\n\n${t('appApplyFailed', { reason })}`,
        isError: true,
      }))
      return { ok: false, reason }
    }
    // All commands of one propose merge into a single undo item (⌘Z / [Undo]
    // rolls back the whole batch in one step)
    const batchUnitId = runtime.univerAPI.getActiveWorkbook()?.getId()
    const undoBatching = batchUnitId
      ? runtime.univer.__getInjector().get(IUndoRedoService).__tempBatchingUndoRedo(batchUnitId)
      : null
    aiBulkUndoGate.active = true
    aiBulkUndoGate.dropped = false
    aiBulkUndoGate.cells = 0
    aiBulkUndoGate.pushed = 0
    // Disposing pushes the batched item through the undo gate, so the success
    // path must settle before reading `dropped` (finally runs after return).
    let batchSettled = false
    const settleUndoBatch = (): void => {
      if (batchSettled) return
      batchSettled = true
      try {
        undoBatching?.dispose()
      } finally {
        aiBulkUndoGate.active = false
      }
    }
    // Set only AFTER a mutation actually committed (end of each op, plus the
    // intermediate commit points of multi-step handlers): a throw with the
    // flag still false really is "unchanged".
    let _anyApplied = false
    try {
      // Structural and layout changes go through the same facade commands as
      // the ribbon, so BeforeCommandExecute gating and the edit journal apply.
      // Every operation routes to its own sheetId — the active sheet at
      // propose time has no special role beyond the existence check above.
      const sheetById = (id: string): typeof worksheet => {
        const found = workbook.getSheetBySheetId(id)
        if (!found) throw new Error(`Unknown sheet: ${id}`)
        return found
      }
      // Range operations execute before cellChanges so structural inserts
      // establish the final coordinate space first. A fill source can itself
      // be one of those pending cell changes (for example CT2="merrick"
      // followed by fill CT2:CT88588), so make the previewed after-value
      // available before it has landed in Univer or the journal.
      const plannedCellContents = new Map<
        string,
        { value: string | number | boolean | null; formula: string | null }
      >()
      for (const change of stored.plan.cellChanges) {
        const cell = parseRange(change.address)
        if (cell.startRow !== cell.endRow || cell.startColumn !== cell.endColumn) continue
        plannedCellContents.set(`${change.sheetId}:${cell.startRow}:${cell.startColumn}`, {
          value: change.after.value,
          formula: change.after.formula ?? null,
        })
      }
      const SHEET_LIFECYCLE_OPS = new Set([
        'add_sheet',
        'delete_sheet',
        'duplicate_sheet',
        'move_sheet',
        'set_sheet_hidden',
        'rename_sheet',
      ])
      // Checked for the whole batch BEFORE anything applies — a mid-loop
      // throw would leave earlier ops committed.
      if (
        workbookStructureLocked(state) &&
        stored.plan.structuralChanges.some((structural) =>
          SHEET_LIFECYCLE_OPS.has(structural.op.op),
        )
      ) {
        throw new Error(t('appWorkbookStructureLocked'))
      }
      for (const structural of stored.plan.structuralChanges) {
        const op = structural.op
        // BeforeCommandExecute gates cancel commands silently; re-check them
        // here so a gated op fails loud instead of reporting success.
        const gateError = lazyGateError(state, op)
        if (gateError) throw new Error(gateError)
        if (op.op === 'insert_rows') sheetById(op.sheetId).insertRowsBefore(op.row - 1, op.count)
        else if (op.op === 'delete_rows') sheetById(op.sheetId).deleteRows(op.row - 1, op.count)
        else if (op.op === 'insert_cols')
          sheetById(op.sheetId).insertColumnsBefore(columnIndex(op.column), op.count)
        else if (op.op === 'delete_cols')
          sheetById(op.sheetId).deleteColumns(columnIndex(op.column), op.count)
        else if (op.op === 'add_sheet')
          workbook.insertSheet(
            op.name,
            op.rows !== undefined || op.columns !== undefined
              ? {
                  sheet: {
                    ...(op.rows !== undefined ? { rowCount: op.rows } : {}),
                    ...(op.columns !== undefined ? { columnCount: op.columns } : {}),
                  },
                }
              : undefined,
          )
        else if (op.op === 'delete_sheet') workbook.deleteSheet(op.sheetId)
        else if (op.op === 'merge_cells') sheetById(op.sheetId).getRange(op.range).merge()
        else if (op.op === 'unmerge_cells') sheetById(op.sheetId).getRange(op.range).breakApart()
        else if (op.op === 'set_row_height') {
          sheetById(op.sheetId).setRowHeights(
            op.row - 1,
            op.count,
            Math.round((op.heightPoints * 96) / 72),
          )
        } else if (op.op === 'set_col_width') {
          sheetById(op.sheetId).setColumnWidths(
            columnIndex(op.column),
            op.count,
            Math.round(op.widthPx),
          )
        } else if (op.op === 'set_rows_hidden') {
          if (op.hidden) sheetById(op.sheetId).hideRows(op.row - 1, op.count)
          else sheetById(op.sheetId).showRows(op.row - 1, op.count)
        } else if (op.op === 'set_cols_hidden') {
          if (op.hidden) sheetById(op.sheetId).hideColumns(columnIndex(op.column), op.count)
          else sheetById(op.sheetId).showColumns(columnIndex(op.column), op.count)
        } else if (op.op === 'duplicate_sheet') {
          if (!workbook) throw new Error(t('appNoWorkbookOpen'))
          const copy = workbook.duplicateSheet(sheetById(op.sheetId))
          _anyApplied = true
          if (op.name) copy.setName(op.name)
        } else if (op.op === 'set_sheet_hidden') {
          if (op.hidden) sheetById(op.sheetId).hideSheet()
          else sheetById(op.sheetId).showSheet()
        } else if (op.op === 'move_sheet') {
          if (!workbook) throw new Error(t('appNoWorkbookOpen'))
          workbook.moveSheet(sheetById(op.sheetId), op.position - 1)
        } else if (op.op === 'add_sparkline') {
          const target = workbook?.getSheetBySheetId(op.sheetId)
          if (!target) throw new Error(`Unknown sheet: ${op.sheetId}`)
          const bounds = parseRange(op.dataRange)
          const rows = Math.min(bounds.endRow - bounds.startRow + 1, 200)
          const base =
            op.targetCell === undefined
              ? { row: bounds.startRow, column: bounds.endColumn + 1 }
              : parseAddress(op.targetCell)
          const sheetName = target.getSheetName()
          const cells = Array.from({ length: rows }, (_, offset) => ({
            cell: `${columnLabel(base.column)}${base.row + offset + 1}`,
            sourceRef: absRangeRef(
              sheetName,
              `${columnLabel(bounds.startColumn)}${bounds.startRow + offset + 1}` +
                `:${columnLabel(bounds.endColumn)}${bounds.startRow + offset + 1}`,
            ),
          }))
          recordSparklineAdd(state.editJournal, {
            id: `sparkline-${Date.now().toString(36)}-${state.editJournal.sparklineAdds.length + 1}`,
            sheetId: op.sheetId,
            type: op.type,
            ...(op.color === undefined ? {} : { color: op.color }),
            cells,
          })
          setPendingEdits(journalSize(state.editJournal))
          queueSparklineInstall(
            runtime,
            lazyWorkbookRef,
            sparklineDisposablesRef,
            sparklineTimerRef,
          )
        } else if (op.op === 'delete_visual') {
          const visual = [...state.file.visuals, ...state.editJournal.visualAdds].find(
            (candidate) => candidate.id === op.visualId || candidate.chartPath === op.visualId,
          )
          if (!visual) throw new Error(`Unknown visual: ${op.visualId}`)
          shapeEditRef.current(visual.id, { remove: true })
        } else if (op.op === 'delete_table') {
          if (!removeTableAdd(state.editJournal, op.sheetId, op.tableName)) {
            throw new Error(t('appTableNotDeletable', { name: op.tableName }))
          }
          setPendingEdits(journalSize(state.editJournal))
        } else if (op.op === 'add_chart') {
          await insertAiChartVisualImpl(visualContext(), runtime, state, op)
        } else if (op.op === 'add_shape') {
          insertAiShapeVisualImpl(visualContext(), runtime, state, op)
        } else if (op.op === 'edit_shape') {
          applyAiShapeEditImpl(visualContext(), runtime, state, op)
        } else if (op.op === 'add_image') {
          const image = imageData.get(op.path)
          if (!image) throw new Error(t('appImageNotLoaded', { path: op.path }))
          insertAiImageVisualImpl(visualContext(), runtime, state, op, image)
        } else if (op.op === 'add_table') {
          applyAiTableAdd(runtime, state, op)
        } else if (op.op === 'add_table_row') {
          applyAiTableRowAdd(runtime, state, op)
        } else if (op.op === 'add_table_column') {
          applyAiTableColumnAdd(runtime, state, op)
        } else if (op.op === 'delete_table_row') {
          applyAiTableRowDelete(runtime, state, op)
        } else if (op.op === 'delete_table_column') {
          applyAiTableColumnDelete(runtime, state, op)
        } else if (op.op === 'add_pivot') {
          applyAiPivotAdd(runtime, state, op)
        } else if (op.op === 'set_hyperlink') {
          applyAiHyperlink(state, sheetById(op.sheetId), op)
        } else if (op.op === 'protect_sheet') {
          const guard = protectSheetGuard(state, op.sheetId, op.protected, op.password !== undefined)
          if (guard) throw new Error(guard)
          const current = effectiveSheetProtection(state, op.sheetId)
          if (!op.protected && current?.hasPassword) {
            // A stale sidecar may report a password without its hash: fail closed.
            if (!current.password) throw new Error(t('appProtectedWithPassword'))
            if (!(await verifySheetPassword(op.password ?? '', current.password))) {
              throw new Error(t('appProtectionWrongPassword'))
            }
          }
          // Re-protecting an already protected sheet keeps its password unless a
          // new one is given; only a verified unprotect clears it.
          const password = !op.protected
            ? null
            : op.password
              ? await hashSheetPassword(op.password)
              : current?.protected
                ? current.password
                : null
          recordSheetProtection(
            state.editJournal,
            op.sheetId,
            {
              protected: op.protected,
              hasPassword: password !== null,
              allow: mergeSheetProtectionAllow(op.allow),
              password,
            },
            state.sheetProtections.get(op.sheetId),
          )
        } else if (op.op === 'set_filter') {
          const target = sheetById(op.sheetId)
          const existing = target.getFilter()
          if (existing) {
            existing.remove()
            // Only count a verified removal — the remove command can be
            // cancelled by an edit gate.
            if (target.getFilter()) throw new Error(t('appAutoFilterRemoveFailed'))
            _anyApplied = true
          }
          if (!target.getRange(op.range).createFilter()) {
            throw new Error(t('appAutoFilterCreateFailed'))
          }
        } else if (op.op === 'clear_filter') {
          const target = sheetById(op.sheetId)
          target.getFilter()?.remove()
          if (target.getFilter()) {
            throw new Error(t('appAutoFilterRemoveFailed'))
          }
        } else if (op.op === 'set_filter_criteria') {
          applyFilterCriteria(
            sheetById(op.sheetId),
            op.column,
            op.values === null ? null : { values: op.values },
          )
        } else if (op.op === 'add_conditional_format') {
          applyAiConditionalFormat(sheetById(op.sheetId), op)
        } else if (op.op === 'clear_conditional_formats') {
          const target = sheetById(op.sheetId)
          for (const rule of target.getConditionalFormattingRules()) {
            if (rule.cfId) {
              target.deleteConditionalFormattingRule(rule.cfId)
              _anyApplied = true
            }
          }
        } else if (op.op === 'set_data_validation') {
          applyAiDataValidation(runtime, sheetById(op.sheetId), op)
        } else if (op.op === 'add_defined_name') {
          if (!workbook) throw new Error(t('appNoWorkbookOpen'))
          workbook.insertDefinedName(op.name, op.ref)
        } else if (op.op === 'delete_defined_name') {
          if (!workbook) throw new Error(t('appNoWorkbookOpen'))
          workbook.deleteDefinedName(op.name)
        } else if (op.op === 'set_page_setup') {
          sheetById(op.sheetId)
          const prior = state.editJournal.pageSetup.get(op.sheetId) ?? {}
          const patch: PageSetupJournalState = {}
          if (op.orientation !== undefined) patch.orientation = op.orientation
          if (op.paperSize !== undefined) patch.paperSize = op.paperSize
          if (op.margins !== undefined) patch.margins = op.margins
          if (op.printGridlines !== undefined) patch.printGridlines = op.printGridlines
          if (op.printHeadings !== undefined) patch.printHeadings = op.printHeadings
          if (op.printArea !== undefined) patch.printArea = op.printArea
          // Scale and fit-to-page are exclusive; whichever the op sets wins,
          // and a fit on one axis keeps the other axis' prior value.
          if (op.scale !== undefined) {
            patch.scale = op.scale
            patch.fitToPage = false
          } else if (op.fitToWidth !== undefined || op.fitToHeight !== undefined) {
            patch.fitToWidth = op.fitToWidth ?? prior.fitToWidth ?? 0
            patch.fitToHeight = op.fitToHeight ?? prior.fitToHeight ?? 0
            patch.fitToPage = patch.fitToWidth > 0 || patch.fitToHeight > 0
          }
          recordPageSetup(state.editJournal, op.sheetId, patch)
        } else if (op.op === 'set_freeze') {
          // Journaled by the set-frozen mutation listener.
          const target = sheetById(op.sheetId)
          if (op.rows === 0 && op.columns === 0) {
            target.cancelFreeze()
          } else {
            target.setFreeze({
              startRow: op.rows > 0 ? op.rows : -1,
              startColumn: op.columns > 0 ? op.columns : -1,
              xSplit: op.columns,
              ySplit: op.rows,
            })
          }
        } else if (op.op === 'refresh_pivot') {
          refreshPivotTablesImpl(pivotContext(), op.sheetId)
        } else if (op.op === 'clear_range') {
          // Range-level clear (>2000 cells). On streamed workbooks each chunk
          // is loaded first so the clear lands on real cells and the edit
          // journal records it; preloaded workbooks clear in one command.
          const targetSheet = sheetById(op.sheetId)
          await applyRangeInLoadedChunks(
            runtime,
            lazyWorkbookRef,
            targetSheet,
            parseRange(op.range),
            (chunk) => {
              targetSheet
                .getRange(
                  chunk.startRow,
                  chunk.startColumn,
                  chunk.endRow - chunk.startRow + 1,
                  chunk.endColumn - chunk.startColumn + 1,
                )
                .clearContent()
            },
            setMessage,
            // Clearing writes no formulas; neighbor columns are irrelevant.
            { neighborColumns: false },
          )
        } else if (op.op === 'fill_range') {
          // Fill/copy: tile the source block across the target with bulk
          // setValues (chunked on streamed workbooks). Relative formula
          // references shift per copy, exactly like Excel's fill handle;
          // validation (geometry, source loaded, cost) ran at propose time.
          const targetSheet = sheetById(op.sheetId)
          const sourceSheet = sheetById(op.sourceSheetId ?? op.sheetId)
          const src = parseRange(op.source)
          const dst = parseRange(op.target)
          const sourceRows = src.endRow - src.startRow + 1
          const sourceColumns = src.endColumn - src.startColumn + 1
          type FillSourceCell = {
            value: string | number | boolean | null
            formula: string | null
            t: number | null
            s: Record<string, unknown> | null
          }
          // Source contents are captured up front: chunk loading evicts the
          // current window, so later reads from the grid could see blanks.
          const lazyState = lazyWorkbookRef.current
          const sourceSheetId = op.sourceSheetId ?? op.sheetId
          // Raw model values and resolved styles, like copy_range: the view
          // model's getValue() returns display text for dates/formatted
          // numbers, and style-pool id strings save without their format.
          const fillStyles = runtime.univerAPI.getActiveWorkbook()?.getWorkbook().getStyles()
          const sourceCells: FillSourceCell[][] = []
          for (let row = 0; row < sourceRows; row += 1) {
            const rowCells: FillSourceCell[] = []
            for (let column = 0; column < sourceColumns; column += 1) {
              const sourceRow = src.startRow + row
              const sourceColumn = src.startColumn + column
              const cell = sourceSheet.getRange(formatAddress(sourceRow, sourceColumn))
              const plannedCell = plannedCellContents.get(
                `${sourceSheetId}:${sourceRow}:${sourceColumn}`,
              )
              const journalCell = lazyState
                ? journalCellContentAt(
                    lazyState.editJournal,
                    sourceSheetId,
                    sourceRow,
                    sourceColumn,
                  )
                : { found: false as const }
              const raw = cell.getCellDatas()[0]?.[0]
              const style = raw?.s ? (fillStyles?.getStyleByCell(raw) ?? null) : null
              rowCells.push({
                value:
                  plannedCell !== undefined
                    ? plannedCell.value
                    : journalCell.found
                      ? journalCell.value
                      : ((raw?.v ?? cell.getValue() ?? null) as FillSourceCell['value']),
                formula:
                  plannedCell !== undefined
                    ? plannedCell.formula
                    : journalCell.found
                      ? journalCell.formula
                      : cell.getFormula() || null,
                // Overlays supply value/formula (grid may lag the journal),
                // but the resident grid cell still holds the latest applied
                // style — session-formatted sources must not go out bare.
                t: raw?.t ?? null,
                s: style ? (style as Record<string, unknown>) : null,
              })
            }
            sourceCells.push(rowCells)
          }
          type FillMatrixCell = {
            v: string | number | boolean | null
            f: string | null
            si: null
            t?: number
            s?: Record<string, unknown>
          }
          // Constant fills skip neighbor-column loads entirely: a target in a
          // freshly inserted column is then journal-owned and applies without
          // waiting for background indexing. Formula fills still need real
          // neighbor values to compute against.
          const fillWritesFormulas = sourceCells.some((row) =>
            row.some((cell) => cell.formula !== null),
          )
          // The journal fast path records a bare value — a styled source
          // (e.g. a date) would save without its number format, showing raw
          // serials. Those fills take the chunked path, which carries t/s.
          const fillCarriesStyle = sourceCells[0]?.[0]?.s != null
          if (
            lazyState &&
            !fillWritesFormulas &&
            !fillCarriesStyle &&
            sourceRows === 1 &&
            sourceColumns === 1
          ) {
            const { fill, purgedCells } = recordBulkConstantFill(lazyState.editJournal, {
              sheetId: op.sheetId,
              startRow: dst.startRow,
              endRow: dst.endRow,
              startColumn: dst.startColumn,
              endColumn: dst.endColumn,
              value: sourceCells[0]?.[0]?.value ?? null,
            })
            const targetIsInsertedThisSession =
              stored.plan.structuralChanges.some(({ op: plannedOp }) => {
                if (plannedOp.op !== 'insert_cols' || plannedOp.sheetId !== op.sheetId) return false
                const index = columnIndex(plannedOp.column)
                return dst.startColumn >= index && dst.endColumn < index + plannedOp.count
              }) ||
              (lazyState.editJournal.structuralOps.get(op.sheetId) ?? []).some(
                (structuralOp) =>
                  structuralOp.kind === 'insert-cols' &&
                  dst.startColumn >= structuralOp.index &&
                  dst.endColumn < structuralOp.index + structuralOp.count,
              )
            const refresh = (direction: 'apply' | 'undo' = 'apply') => {
              const current = lazyWorkbookRef.current
              if (!current) return
              setPendingEdits(journalSize(current.editJournal))
              const active = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()
              if (active?.getSheetId() !== op.sheetId) return
              if (targetIsInsertedThisSession) {
                // The inserted column has no underlying file cells to restore.
                // Update only the resident intersection; evicting the whole
                // viewport made unrelated A:J data flash blank while a CT fill
                // reloaded asynchronously.
                const loaded = current.loadedRanges.get(op.sheetId)
                if (!loaded) return
                const startRow = Math.max(loaded.startRow, fill.startRow)
                const endRow = Math.min(loaded.endRow, fill.endRow)
                const startColumn = Math.max(loaded.startColumn, fill.startColumn)
                const endColumn = Math.min(loaded.endColumn, fill.endColumn)
                if (startRow > endRow || startColumn > endColumn) return
                const value = direction === 'undo' ? null : fill.value
                const matrix = Array.from({ length: endRow - startRow + 1 }, () =>
                  Array.from({ length: endColumn - startColumn + 1 }, () => ({
                    v: value,
                    f: null,
                    si: null,
                  })),
                )
                journalSuppression.active = true
                try {
                  active
                    .getRange(
                      startRow,
                      startColumn,
                      endRow - startRow + 1,
                      endColumn - startColumn + 1,
                    )
                    .setValues(matrix)
                  // Undo may have reinstated purged pre-fill entries (a
                  // clear, a copy — possibly formulas or rich text); replay
                  // them with the same overlay full reloads use.
                  if (direction === 'undo') {
                    applyJournalOverlay(active, current.editJournal, {
                      startRow,
                      endRow,
                      startColumn,
                      endColumn,
                    })
                  }
                } finally {
                  journalSuppression.active = false
                }
                return
              }
              current.loadedRanges.delete(op.sheetId)
              void loadVisibleRange(runtime, lazyWorkbookRef, active, setMessage)
            }
            if (targetIsInsertedThisSession) {
              pushBulkFillUndo(
                runtime,
                fill,
                purgedCells,
                ({ fill: carriedFill, purgedCells: carriedPurged, direction }) => {
                  const current = lazyWorkbookRef.current
                  if (!current) return false
                  if (direction === 'undo') {
                    removeBulkConstantFill(current.editJournal, carriedFill)
                    restoreJournalCells(current.editJournal, carriedFill.sheetId, carriedPurged)
                  } else {
                    recordBulkConstantFill(current.editJournal, carriedFill)
                  }
                  refresh(direction === 'undo' ? 'undo' : 'apply')
                  return true
                },
              )
            } else {
              // Existing columns need their prior values to undo. Keep the
              // in-session closure path; undo-carry intentionally truncates it
              // at Save rather than pretending the old values are recoverable.
              pushVisualUndo(runtime, {
                undo: () => {
                  removeBulkConstantFill(lazyState.editJournal, fill)
                  restoreJournalCells(lazyState.editJournal, fill.sheetId, purgedCells)
                  refresh('undo')
                },
                redo: () => {
                  recordBulkConstantFill(lazyState.editJournal, fill)
                  refresh()
                },
              })
            }
            queueChartDataSync(op.sheetId, dst)
            refresh()
            continue
          }
          await applyRangeInLoadedChunks(
            runtime,
            lazyWorkbookRef,
            targetSheet,
            dst,
            (chunk) => {
              const matrix: FillMatrixCell[][] = []
              for (let row = chunk.startRow; row <= chunk.endRow; row += 1) {
                const matrixRow: FillMatrixCell[] = []
                for (let column = chunk.startColumn; column <= chunk.endColumn; column += 1) {
                  const sourceRowOffset = (row - dst.startRow) % sourceRows
                  const sourceColumnOffset = (column - dst.startColumn) % sourceColumns
                  const source = sourceCells[sourceRowOffset]?.[sourceColumnOffset]
                  if (source?.formula) {
                    const rowDelta = row - (src.startRow + sourceRowOffset)
                    const columnDelta = column - (src.startColumn + sourceColumnOffset)
                    matrixRow.push({
                      v: null,
                      f: offsetFormulaRefs(source.formula, rowDelta, columnDelta),
                      si: null,
                      ...(source.s ? { s: source.s } : {}),
                    })
                  } else {
                    matrixRow.push({
                      v: source?.value ?? null,
                      f: null,
                      si: null,
                      ...(source?.t != null ? { t: source.t } : {}),
                      ...(source?.s ? { s: source.s } : {}),
                    })
                  }
                }
                matrix.push(matrixRow)
              }
              targetSheet
                .getRange(
                  chunk.startRow,
                  chunk.startColumn,
                  chunk.endRow - chunk.startRow + 1,
                  chunk.endColumn - chunk.startColumn + 1,
                )
                .setValues(matrix)
            },
            setMessage,
            { neighborColumns: fillWritesFormulas },
          )
        } else if (op.op === 'copy_range') {
          // Copy one block once: the source is read chunk by chunk (loading
          // streamed regions first, so cached file values are real), then the
          // target is written the same way. Relative formula references shift
          // by the block offset, exactly like Excel paste; geometry/overlap
          // were validated at propose time, so read-then-write is safe.
          const targetSheet = sheetById(op.sheetId)
          const sourceSheet = sheetById(op.sourceSheetId ?? op.sheetId)
          const src = parseRange(op.source)
          const dst = copyTargetBounds(op)
          const rowDelta = dst.startRow - src.startRow
          const columnDelta = dst.startColumn - src.startColumn
          // v/t/s come from the raw cell model: getValues() reads the view
          // model, where the numfmt interceptor has already replaced dates
          // and formatted numbers with their display strings — copying that
          // turns a date serial into text. The display string is still kept,
          // but only for filter matching (its long-standing semantics).
          type CopyCell = {
            v: string | number | boolean | null
            t: number | null
            s: Record<string, unknown> | null
            display: string | number | boolean | null
            f: string | null
          }
          // Styles resolve to objects up front: the edit journal ignores
          // style-pool id strings, so ids would save without their number
          // format.
          const workbookStyles = runtime.univerAPI.getActiveWorkbook()?.getWorkbook().getStyles()
          const sourceCells: CopyCell[][] = []
          // Streamed unfiltered copies read the sidecar payload directly —
          // installing every source chunk into the grid and reading it back
          // dominated bulk-copy time and transient memory. Filter matching
          // needs the grid's display text, so filtered copies keep the grid
          // path; so does full-load mode (already resident, no load cost).
          const directSource =
            op.filterColumn === undefined &&
            lazyWorkbookRef.current &&
            !lazyWorkbookRef.current.formulaMode
              ? await readCopySourceDirect(
                  lazyWorkbookRef,
                  op.sourceSheetId ?? op.sheetId,
                  src,
                  setMessage,
                )
              : null
          if (directSource) {
            for (let row = 0; row < directSource.length; row += 1) {
              const rowIn = directSource[row]
              if (!rowIn) continue
              sourceCells[row] = rowIn.map((cell) => ({
                v: cell.v,
                t: cell.t,
                s: cell.s,
                display: cell.v,
                f: cell.f,
              }))
            }
          }
          if (!directSource)
            await applyRangeInLoadedChunks(
              runtime,
              lazyWorkbookRef,
              sourceSheet,
              src,
              (chunk) => {
                const chunkRange = sourceSheet.getRange(
                  chunk.startRow,
                  chunk.startColumn,
                  chunk.endRow - chunk.startRow + 1,
                  chunk.endColumn - chunk.startColumn + 1,
                )
                const values = chunkRange.getValues() as (string | number | boolean | null)[][]
                const rawCells = chunkRange.getCellDatas()
                const formulas = chunkRange.getFormulas()
                for (let row = chunk.startRow; row <= chunk.endRow; row += 1) {
                  const rowCells: CopyCell[] = []
                  for (let column = chunk.startColumn; column <= chunk.endColumn; column += 1) {
                    const display =
                      values[row - chunk.startRow]?.[column - chunk.startColumn] ?? null
                    const raw = rawCells[row - chunk.startRow]?.[column - chunk.startColumn]
                    const style = raw?.s ? (workbookStyles?.getStyleByCell(raw) ?? null) : null
                    rowCells.push({
                      // rich-text cells have no plain v anywhere (display
                      // included); degrade to their dataStream text
                      v: (raw?.v as CopyCell['v']) ?? richCellText(raw) ?? display,
                      t: raw?.t ?? null,
                      s: style ? (style as Record<string, unknown>) : null,
                      display,
                      f: formulas[row - chunk.startRow]?.[column - chunk.startColumn] || null,
                    })
                  }
                  sourceCells[row - src.startRow] = rowCells
                }
              },
              setMessage,
              // Reading source values/formula text never needs neighbor columns.
              { neighborColumns: false },
            )
          // A filtered copy keeps only the matching source rows, compacted at
          // the target, as static values (per-row formula reference shifts
          // would be irregular under compaction, and extraction wants data).
          const filtered = op.filterColumn !== undefined
          const sourceRows = filteredCopySourceRows(op, (row, column) => {
            const cell = sourceCells[row - src.startRow]?.[column - src.startColumn]
            return matchableCellText(cell?.display ?? null)
          })
          if (sourceRows === null) {
            throw new Error(
              `copy_range filter matched no source rows — no ${op.filterColumn} cell in ${op.source} equals ` +
                `${(op.filterValues ?? []).join(', ')} (matching is trimmed and case-insensitive). ` +
                'Read the column to check the actual values.',
            )
          }
          const writeBounds = filtered
            ? { ...dst, endRow: dst.startRow + sourceRows.length - 1 }
            : { ...dst }
          if (filtered && writeBounds.endRow >= targetSheet.getMaxRows()) {
            throw new Error(
              `copy_range filter matched ${sourceRows.length} rows, but the target sheet grid has only ` +
                `${targetSheet.getMaxRows()} rows (the write would reach row ${writeBounds.endRow + 1}) — ` +
                'create the target sheet with enough rows (add_sheet rows) or insert_rows first, then retry.',
            )
          }
          // Streamed (cached-value) mode never installs `f` into the grid; the
          // harvested formula index recovers the source formulas so an
          // unfiltered copy carries them live — their referenced file cells
          // are loaded & pinned into the engine like any streamed formula
          // write. Over the shared session pin budget (or an over-expensive
          // formula, or a failed pin read) the copy falls back to the source
          // cells' current values and says so in the tool result.
          const carriedFormulas = new Map<string, string>()
          if (!filtered) {
            const lazy = lazyWorkbookRef.current
            if (lazy && !lazy.formulaMode) {
              const copySourceSheetId = op.sourceSheetId ?? op.sheetId
              for (let row = src.startRow; row <= src.endRow; row += 1) {
                for (let column = src.startColumn; column <= src.endColumn; column += 1) {
                  const cell = sourceCells[row - src.startRow]?.[column - src.startColumn]
                  if (!cell || cell.f !== null) continue
                  // The direct read carries the file's formula text per cell;
                  // the grid path recovers it from the harvested index.
                  const text = directSource
                    ? directSource[row - src.startRow]?.[column - src.startColumn]?.fileFormula
                    : indexedFormulaText(lazy, copySourceSheetId, row, column)
                  if (text) carriedFormulas.set(`${row}:${column}`, text)
                }
              }
              if (carriedFormulas.size > 0 && workbook) {
                const freezeAll = (reason: string): void => {
                  notices.push(
                    `copy_range ${op.source}: ${carriedFormulas.size} formula cell(s) were ` +
                      `copied as their current values — ${reason}.`,
                  )
                  carriedFormulas.clear()
                }
                const carryPlan = carryCopyFormulasPlan(
                  lazy,
                  workbook,
                  op.sheetId,
                  targetSheet.getSheetName(),
                  carriedFormulas,
                  rowDelta,
                  columnDelta,
                )
                if (!carryPlan.ok) {
                  freezeAll(carryPlan.reason)
                } else if (
                  carryPlan.needs.size > 0 &&
                  !(await pinStreamedPrecedents(runtime, lazyWorkbookRef, carryPlan.needs))
                ) {
                  freezeAll(
                    'the cells they reference could not be loaded right now; ' +
                      'retry the copy in a moment to carry them live',
                  )
                }
              }
            }
          }
          // Copied formulas need real neighbor values at the target to
          // compute against; value-only copies load just the target columns.
          const copyWritesFormulas =
            carriedFormulas.size > 0 ||
            (!filtered && sourceCells.some((row) => row?.some((cell) => cell.f !== null)))
          await applyRangeInLoadedChunks(
            runtime,
            lazyWorkbookRef,
            targetSheet,
            writeBounds,
            (chunk) => {
              const matrix: {
                v: string | number | boolean | null
                f: string | null
                si: null
                t?: number
                s?: Record<string, unknown>
              }[][] = []
              for (let row = chunk.startRow; row <= chunk.endRow; row += 1) {
                const matrixRow: (typeof matrix)[number] = []
                const sourceRow = sourceRows[row - dst.startRow]
                for (let column = chunk.startColumn; column <= chunk.endColumn; column += 1) {
                  const cell =
                    sourceRow === undefined
                      ? undefined
                      : sourceCells[sourceRow - src.startRow]?.[column - dst.startColumn]
                  const formulaText =
                    !filtered && cell && sourceRow !== undefined
                      ? (cell.f ??
                        carriedFormulas.get(
                          `${sourceRow}:${src.startColumn + (column - dst.startColumn)}`,
                        ) ??
                        null)
                      : null
                  if (formulaText && cell) {
                    matrixRow.push({
                      v: null,
                      f: offsetFormulaRefs(formulaText, rowDelta, columnDelta),
                      si: null,
                      ...(cell.s ? { s: cell.s } : {}),
                    })
                  } else {
                    matrixRow.push({
                      v: cell?.v ?? null,
                      f: null,
                      si: null,
                      ...(cell?.t != null ? { t: cell.t } : {}),
                      ...(cell?.s ? { s: cell.s } : {}),
                    })
                  }
                }
                matrix.push(matrixRow)
              }
              targetSheet
                .getRange(
                  chunk.startRow,
                  chunk.startColumn,
                  chunk.endRow - chunk.startRow + 1,
                  chunk.endColumn - chunk.startColumn + 1,
                )
                .setValues(matrix)
            },
            setMessage,
            { neighborColumns: copyWritesFormulas },
          )
        } else if (op.op === 'convert_to_values') {
          // Freeze formulas into their computed values, chunk by chunk. The
          // write is a sparse object matrix (absolute row/column keys) with
          // only the formula cells, one command per chunk — non-formula
          // cells, including rich text, are never touched.
          const targetSheet = sheetById(op.sheetId)
          await applyRangeInLoadedChunks(
            runtime,
            lazyWorkbookRef,
            targetSheet,
            parseRange(op.range),
            (chunk) => {
              const chunkRange = targetSheet.getRange(
                chunk.startRow,
                chunk.startColumn,
                chunk.endRow - chunk.startRow + 1,
                chunk.endColumn - chunk.startColumn + 1,
              )
              // Raw model values: getValues() reads the view model, where the
              // numfmt interceptor rewrote formatted results into display
              // strings — freezing those would turn dates/percentages into
              // text (the cell keeps its number format, so the raw value
              // still renders identically). Formulas the engine cannot
              // compute still SHOW the file's cached result via a
              // display-only interceptor while the model holds an error —
              // freezing that error would lose the visible value, so those
              // fall back to the display text.
              const rawCells = chunkRange.getCellDatas()
              const displays = chunkRange.getValues() as (string | number | boolean | null)[][]
              const formulas = chunkRange.getFormulas()
              const updates: Record<
                number,
                Record<
                  number,
                  { v: string | number | boolean | null; t?: number; f: null; si: null }
                >
              > = {}
              let touched = 0
              for (let row = chunk.startRow; row <= chunk.endRow; row += 1) {
                for (let column = chunk.startColumn; column <= chunk.endColumn; column += 1) {
                  if (!formulas[row - chunk.startRow]?.[column - chunk.startColumn]) continue
                  const raw = rawCells[row - chunk.startRow]?.[column - chunk.startColumn]
                  const display =
                    displays[row - chunk.startRow]?.[column - chunk.startColumn] ?? null
                  let value = (raw?.v as string | number | boolean | null | undefined) ?? null
                  let keepType = true
                  const engineError = typeof value === 'string' && value.startsWith('#')
                  if ((value === null || engineError) && display !== null && display !== value) {
                    value = display
                    keepType = false
                  }
                  ;(updates[row] ??= {})[column] = {
                    v: value,
                    f: null,
                    si: null,
                    ...(keepType && raw?.t != null ? { t: raw.t } : {}),
                  }
                  touched += 1
                }
              }
              if (touched > 0) chunkRange.setValues(updates)
            },
            setMessage,
          )
        } else if (op.op === 'find_replace') {
          // Range-level replace (>MAX_EXPANDED_CELL_OPS cells): scan loaded
          // chunks and rewrite only the matching text cells with a sparse
          // object-matrix write (one command per chunk). Formula cells and
          // non-string values are skipped, matching the per-cell path.
          const targetSheet = sheetById(op.sheetId)
          const matchCase = op.matchCase ?? false
          const needle = matchCase ? op.find : op.find.toLowerCase()
          // Spaces trimmed, line breaks kept — same convention as the find
          // dialog (lazy-find.ts) so chunk replaces agree with per-cell ones.
          const trimSpaces = (s: string): string => s.replace(/^ +/g, '').replace(/ +$/g, '')
          await applyRangeInLoadedChunks(
            runtime,
            lazyWorkbookRef,
            targetSheet,
            parseRange(op.range),
            (chunk) => {
              const chunkRange = targetSheet.getRange(
                chunk.startRow,
                chunk.startColumn,
                chunk.endRow - chunk.startRow + 1,
                chunk.endColumn - chunk.startColumn + 1,
              )
              // Raw model values: the view model shows formatted numbers and
              // dates as strings, so matching on it would overwrite them with
              // replacement text (type corruption). Mirrors the per-cell path.
              // Rich-text cells have no plain v — degrade them to display
              // text, like copy_range, so they still participate.
              const rawCells = chunkRange.getCellDatas()
              const formulas = chunkRange.getFormulas()
              const updates: Record<
                number,
                Record<number, { v: string; f: null; si: null; p?: null }>
              > = {}
              let touched = 0
              for (let row = chunk.startRow; row <= chunk.endRow; row += 1) {
                for (let column = chunk.startColumn; column <= chunk.endColumn; column += 1) {
                  if (formulas[row - chunk.startRow]?.[column - chunk.startColumn]) continue
                  const raw = rawCells[row - chunk.startRow]?.[column - chunk.startColumn]
                  const isRich = raw?.p != null && raw?.v == null
                  // rich cells materialize no v anywhere (display included) —
                  // their text lives in the p dataStream
                  const value = raw?.v ?? (isRich ? richCellText(raw) : null)
                  if (typeof value !== 'string') continue
                  const haystack = matchCase ? value : value.toLowerCase()
                  let next: string | null = null
                  if (op.wholeCell) {
                    if (trimSpaces(haystack) === needle.trim()) next = op.replace
                  } else if (haystack.includes(needle)) {
                    next = replaceOccurrences(value, op.find, op.replace, matchCase)
                  }
                  if (next === null || next === value) continue
                  // rich-text matches must clear the document, or setValues
                  // merges and the old rich text keeps rendering
                  ;(updates[row] ??= {})[column] = isRich
                    ? { v: next, f: null, si: null, p: null }
                    : { v: next, f: null, si: null }
                  touched += 1
                }
              }
              if (touched > 0) chunkRange.setValues(updates)
            },
            setMessage,
            // Replacing text in value cells never involves formulas.
            { neighborColumns: false },
          )
        } else if (op.op === 'sort_range') {
          // Range-level sort (>MAX_EXPANDED_CELL_OPS cells). Pass 1 loads
          // every chunk and copies the raw cell payloads out (formulas reject
          // loud — moving formula text re-targets relative references); the
          // row order comes from the same comparator as the per-cell path;
          // pass 2 reloads each chunk and rewrites the moved rows, carrying
          // each value's own t (forced-text cells must not re-infer as
          // numbers). Values move, formats stay, like the per-cell path — the
          // value-only write keeps the target cell's existing style.
          const targetSheet = sheetById(op.sheetId)
          const bounds = parseRange(op.range)
          const sortWidth = bounds.endColumn - bounds.startColumn + 1
          const sortHeight = bounds.endRow - bounds.startRow + 1
          const headerRows = (op.hasHeader ?? false) ? 1 : 0
          type SortCell = {
            v: string | number | boolean | null
            t: number | null
            rich: boolean
          }
          const sortCells: SortCell[][] = Array.from({ length: sortHeight }, () =>
            Array.from({ length: sortWidth }, (): SortCell => ({ v: null, t: null, rich: false })),
          )
          await applyRangeInLoadedChunks(
            runtime,
            lazyWorkbookRef,
            targetSheet,
            bounds,
            (chunk) => {
              const chunkRange = targetSheet.getRange(
                chunk.startRow,
                chunk.startColumn,
                chunk.endRow - chunk.startRow + 1,
                chunk.endColumn - chunk.startColumn + 1,
              )
              const rawCells = chunkRange.getCellDatas()
              const formulas = chunkRange.getFormulas()
              for (let row = chunk.startRow; row <= chunk.endRow; row += 1) {
                for (let column = chunk.startColumn; column <= chunk.endColumn; column += 1) {
                  // Header cells never move, so a formula there is fine —
                  // the per-cell path only reads from the first data row too.
                  const isHeader = row < bounds.startRow + headerRows
                  if (!isHeader && formulas[row - chunk.startRow]?.[column - chunk.startColumn]) {
                    throw new Error(
                      `The sort range contains a formula at ${formatAddress(row, column)} — ` +
                        'sorting would silently re-target its references. Sort values only, ' +
                        'or convert formulas to values first.',
                    )
                  }
                  const raw = rawCells[row - chunk.startRow]?.[column - chunk.startColumn]
                  // rich cells materialize no v anywhere — degrade to their
                  // dataStream text, like copy_range / find_replace
                  const isRich = raw?.p != null && raw?.v == null
                  sortCells[row - bounds.startRow]![column - bounds.startColumn] = {
                    v:
                      (raw?.v as string | number | boolean | null | undefined) ??
                      (isRich ? richCellText(raw) : null) ??
                      null,
                    t: isRich ? null : (raw?.t ?? null),
                    rich: isRich,
                  }
                }
              }
            },
            setMessage,
            // Sorting only moves plain values; formulas are rejected above.
            { neighborColumns: false },
          )
          const dataRows = sortCells.slice(headerRows)
          const order = computeSortedRowOrder(
            dataRows.map((row) => row.map((cell) => cell.v)),
            columnIndex(op.byColumn) - bounds.startColumn,
            op.order === 'asc',
          )
          const movedRows = order
            .map((sourceIndex, target) => ({ sourceIndex, target }))
            .filter((entry) => entry.sourceIndex !== entry.target)
          if (movedRows.length > 0) {
            await applyRangeInLoadedChunks(
              runtime,
              lazyWorkbookRef,
              targetSheet,
              bounds,
              (chunk) => {
                const updates: Record<
                  number,
                  Record<
                    number,
                    {
                      v: string | number | boolean | null
                      f: null
                      si: null
                      t: number | null
                      p?: null
                    }
                  >
                > = {}
                let touched = 0
                for (const { sourceIndex, target } of movedRows) {
                  const row = bounds.startRow + headerRows + target
                  if (row < chunk.startRow || row > chunk.endRow) continue
                  const sourceRow = dataRows[sourceIndex]
                  const targetRow = dataRows[target]
                  if (!sourceRow || !targetRow) continue
                  const startColumn = Math.max(chunk.startColumn, bounds.startColumn)
                  const endColumn = Math.min(chunk.endColumn, bounds.endColumn)
                  for (let column = startColumn; column <= endColumn; column += 1) {
                    const offset = column - bounds.startColumn
                    const sourceCell = sourceRow[offset]
                    const targetCell = targetRow[offset]
                    if (!sourceCell || !targetCell) continue
                    ;(updates[row] ??= {})[column] = {
                      v: sourceCell.v,
                      f: null,
                      si: null,
                      // Always written: the sparse patch merges into the
                      // target, so an omitted t would leave the target's old
                      // type on the moved value (a number landing on a
                      // forced-text cell would keep t=text).
                      t: sourceCell.t,
                      // targets that held rich text must clear the document,
                      // or setValues merges and the old rich text keeps
                      // rendering
                      ...(targetCell.rich ? { p: null } : {}),
                    }
                    touched += 1
                  }
                }
                if (touched > 0) {
                  targetSheet
                    .getRange(
                      chunk.startRow,
                      chunk.startColumn,
                      chunk.endRow - chunk.startRow + 1,
                      chunk.endColumn - chunk.startColumn + 1,
                    )
                    .setValues(updates)
                }
              },
              setMessage,
              { neighborColumns: false },
            )
          }
        } else if (op.op === 'set_note') {
          const target = sheetById(op.sheetId)
          const noteRange = target.getRange(op.address)
          if (op.text === null) {
            noteRange.deleteNote()
          } else {
            const cell = parseAddress(op.address)
            noteRange.createOrUpdateNote({
              id: `note-${op.sheetId}-${cell.row}-${cell.column}`,
              row: cell.row,
              col: cell.column,
              width: 220,
              height: 90,
              note: op.text,
            })
          }
        } else if (op.op === 'add_echart') {
          // AI add_echart:海报快照由渲染层生成(沙箱出图),元数据随 journal
          const poster = await renderEchartPoster(op.optionJson, op.title)
          insertAiEchartVisualImpl(visualContext(), runtime, state, op, poster)
        } else {
          chartEditRef.current(
            op.chartPath,
            await buildAiChartEditImpl(visualContext(), state, workbook, op),
          )
        }
        _anyApplied = true
      }
      setPendingEdits(journalSize(state.editJournal))
      // Streaming mode: formulas in this batch may reference file cells the
      // engine does not hold — load & pin them first so the formulas compute
      // correctly and survive eviction (propose checked the session budget).
      if (!state.formulaMode) {
        const streamedNeeds = new Map<string, Set<number>>()
        let refSheets: StreamedRefSheet[] | undefined
        for (const change of stored.plan.cellChanges) {
          if (!change.after.formula) continue
          refSheets ??= streamedRefSheetList(state, workbook)
          collectStreamedFormulaPrecedents(
            change.after.formula,
            change.sheetId,
            refSheets,
            streamedNeeds,
            state.closure.pinned,
          )
        }
        if (
          streamedNeeds.size > 0 &&
          !(await pinStreamedPrecedents(runtime, lazyWorkbookRef, streamedNeeds))
        ) {
          throw new Error(
            'The cells referenced by the formulas could not be loaded from the streamed workbook — ' +
              'the formulas were not written; retry in a moment.',
          )
        }
      }
      for (const change of stored.plan.cellChanges) {
        const range = sheetById(change.sheetId).getRange(change.address)
        if (change.after.formula) range.setFormula(change.after.formula)
        else if (change.after.value === null) range.clearContent()
        else {
          // Explicit f/si null mirrors the cell editor: overwriting a formula
          // cell with a value must clear the formula (in Univer and journal).
          // A rich-text target also needs p cleared, or setValues merges and
          // the old document keeps rendering over the new value.
          const wasRich = range.getCellDatas()[0]?.[0]?.p != null
          range.setValues([
            wasRich
              ? [{ v: change.after.value, f: null, si: null, p: null }]
              : [{ v: change.after.value, f: null, si: null }],
          ])
        }
        _anyApplied = true
      }
      // Same facade setters as the ribbon, so the edit journal records them
      // (indent included — it lands as a pd patch in set-range-values).
      for (const formatChange of stored.plan.formatChanges) {
        applyFormatPatchToRange(
          sheetById(formatChange.sheetId).getRange(formatChange.range),
          formatChange.format,
        )
        _anyApplied = true
      }
      for (const rename of stored.plan.sheetRenames) {
        sheetById(rename.sheetId).setName(rename.after)
        _anyApplied = true
      }
      lazyPreviewRef.current = null
      setPreview(null)
      setMessage(t('appAppliedJournaled'))
      settleUndoBatch()
      if (aiBulkUndoGate.dropped) {
        notices.push(
          'this change is too large for the undo history — the [Undo] button and ⌘Z will not revert it',
        )
      }
      return notices.length > 0 ? { ok: true, notices } : { ok: true }
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : t('appApplyTxFailed')
      setMessage(reason)
      // The chat answer already promised the change — surface the failure
      // there too, or it silently never lands on the canvas.
      patchLastAssistant((entry) =>
        entry.text.includes(reason)
          ? entry
          : {
              ...entry,
              text: `${entry.text}\n\n${t('appApplyFailed', { reason })}`,
              isError: true,
            },
      )
    }
    let verified: ApplyOutcome | null = null
    const outcome = await applyChangePlan(
      stored.plan,
      opExecutorContext(runtime, workbook, state),
      {
        verifyBeforeApply: () => {
          if (lazyPreviewRef.current !== stored || lazyWorkbookRef.current !== state) {
            verified = { ok: false, reason: t('appApplyTxFailed') }
            return verified
          }
          // The reader throws when a planned sheet no longer exists — treat that as
          // drift too (the plan can no longer apply as previewed).
          let stillMatches: boolean
          try {
            stillMatches = planStillMatches(stored.plan, lazyWorkbookCellReader(workbook))
          } catch {
            stillMatches = false
          }
          if (stillMatches) return null
          const reason = t('appWorkbookChangedSincePreview')
          setMessage(reason)
          reportFailure(reason)
          verified = { ok: false, reason }
          return verified
        },
      },
    )
    if (outcome.ok) {
      lazyPreviewRef.current = null
      setPreview(null)
    } else if (outcome !== verified && outcome.reason) {
      reportFailure(outcome.reason)
    }
    return outcome
  }

  /** Ribbon/dialog edits run the same executor as AI proposals (op-executor.ts). */
  function runUiOps(
    ops: readonly WorkbookOperation[],
    successMessage?: string | null,
  ): Promise<ApplyOutcome> {
    return runUiOpSteps([() => ops], successMessage)
  }

  /** Each step's ops are planned once the steps before it have applied; all of them are one undo step. */
  function runUiOpSteps(
    steps: ReadonlyArray<() => readonly WorkbookOperation[]>,
    successMessage?: string | null,
    batch: readonly WorkbookOperation[] = [],
  ): Promise<ApplyOutcome> {
    const runtime = univerRef.current
    const state = lazyWorkbookRef.current
    const workbook = runtime?.univerAPI.getActiveWorkbook()
    if (!runtime || !state || !workbook) {
      return Promise.resolve({ ok: false, reason: t('appNoWorkbookOpen') })
    }
    const plans = steps.map((step) => () => planFromOps(step(), workbook, 'ribbon'))
    let plan: ChangePlan
    try {
      plan = plans[0]!()
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : t('appApplyTxFailed')
      setMessage(reason)
      return Promise.resolve({ ok: false, reason })
    }
    return applyChangePlan(plan, opExecutorContext(runtime, workbook, state), {
      userFacing: true,
      ...(successMessage === undefined ? {} : { successMessage }),
      then: { ops: batch, plans: plans.slice(1) },
      // The apply queues behind in-flight applies; the file may be closed or
      // replaced meanwhile — drop the click silently rather than mutate the
      // wrong workbook.
      verifyBeforeApply: () =>
        lazyWorkbookRef.current !== state ||
        univerRef.current !== runtime ||
        runtime.univerAPI.getActiveWorkbook()?.getId() !== workbook.getId()
          ? { ok: false, reason: t('appApplyTxFailed') }
          : null,
    })
  }

  /** App-scope refs/state bundle for the extracted op executors (op-executor.ts). */
  function opExecutorContext(
    runtime: UniverRuntime,
    workbook: ActiveWorkbook,
    state: LazyWorkbookState,
  ): OpExecutorContext {
    return {
      runtime,
      workbook,
      state,
      lazyWorkbookRef,
      sparklineDisposablesRef,
      sparklineTimerRef,
      shapeEditRef,
      chartEditRef,
      setMessage,
      setPendingEdits,
      visualContext,
      pivotContext,
      queueChartDataSync,
    }
  }

  function handleUndo(steps?: number): void {
    const count =
      typeof steps === 'number' && Number.isFinite(steps) ? Math.max(1, Math.floor(steps)) : 1
    const fromAiBatch = typeof steps === 'number'
    const clearInlineUndo = () => {
      if (!fromAiBatch) return
      patchLastAssistant(({ autoApplied: _autoApplied, ...entry }) => entry)
    }
    // Mirror ⌘Z: interactive grid edits live on Univer's undo stack even in a
    // blank in-memory workbook, so drain that stack first; the adapter's
    // revision history (AI plan applies) is the fallback once it is empty.
    if (lazyWorkbookRef.current || univerHist.canUndo) {
      const api = univerRef.current?.univerAPI
      if (!api) return
      void (async () => {
        for (let step = 0; step < count; step += 1) await api.undo()
        clearInlineUndo()
      })()
      return
    }
    try {
      let receipt = adapterRef.current.undo()
      for (let step = 1; step < count; step += 1) receipt = adapterRef.current.undo()
      // Rebuild instead of patching: undo can remove cells and reverse
      // structural changes, neither of which syncUniver can express.
      loadSnapshotIntoUniver(
        univerRef.current,
        adapterRef.current.getSnapshot(),
        'new-workbook',
        'Untitled',
      )
      queueDemoVisualInstallForActiveSheet()
      setRevision(receipt.revision)
      setPreview(null)
      setMessage(t('appUndoCommitted', { revision: receipt.revision }))
      clearInlineUndo()
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : t('appUndoFailed'))
    }
  }

  /// QAT Redo: workbook history via Univer, same path as the app menu's ⇧⌘Z
  /// (the demo adapter has no redo, matching the menu's behavior).
  function handleRedo(): void {
    void univerRef.current?.univerAPI.redo()
  }

  function disposePageBreakLayers(sheetId: string): void {
    const layers = pageBreakLayersRef.current.get(sheetId) ?? []
    pageBreakLayersRef.current.delete(sheetId)
    for (const layer of layers) {
      try {
        layer.dispose()
      } catch {
        // The float layer already died with a closed workbook.
      }
    }
  }

  /// (Re)installs the overlay for one sheet that has the preview enabled.
  function installPageBreakLayers(sheetId: string): void {
    const runtime = univerRef.current
    const state = lazyWorkbookRef.current
    const worksheet = runtime?.univerAPI.getActiveWorkbook()?.getSheetBySheetId(sheetId)
    if (!runtime || !state || !worksheet) return
    const breaks = effectivePageBreaks(state, sheetId)
    if (breaks === null) return
    disposePageBreakLayers(sheetId)
    pageBreakIdRef.current += 1
    const fileSheet = state.file.sheets.find((sheet) => sheet.id === sheetId)
    const ops = state.editJournal.structuralOps.get(sheetId) ?? []
    // The preview tiles pages inside the effective print area (envelope of
    // multiple areas) and shades everything outside — WPS 分页预览 semantics.
    const setup = resolveEffectivePageSetup(
      state.editJournal.pageSetup.get(sheetId) ?? {},
      state.sheetFilePageSetups.get(sheetId) ?? null,
      {
        ...(fileSheet?.printArea === undefined ? {} : { printArea: fileSheet.printArea }),
        ...(fileSheet?.printTitles === undefined ? {} : { printTitles: fileSheet.printTitles }),
      },
      ops,
    )
    let printArea: PrintAreaBounds | null = null
    for (const area of setup.printAreas) {
      try {
        const bounds = parseRange(area)
        printArea = printArea
          ? {
              startRow: Math.min(printArea.startRow, bounds.startRow),
              startColumn: Math.min(printArea.startColumn, bounds.startColumn),
              endRow: Math.max(printArea.endRow, bounds.endRow),
              endColumn: Math.max(printArea.endColumn, bounds.endColumn),
            }
          : bounds
      } catch {
        // An unparsable area falls back to whole-sheet tiling, like the export.
      }
    }
    pageBreakLayersRef.current.set(
      sheetId,
      installPageBreakPreview(
        runtime,
        worksheet,
        state.editJournal.pageSetup.get(sheetId) ?? {},
        breaks,
        {
          rows: (fileSheet?.rowCount ?? 0) + netAxisDelta(ops, 'row'),
          columns: (fileSheet?.columnCount ?? 0) + netAxisDelta(ops, 'column'),
        },
        `page-break-${pageBreakIdRef.current}`,
        printArea,
        (patch, removed) => {
          const current = lazyWorkbookRef.current
          if (!current) return
          recordPageSetup(current.editJournal, sheetId, patch)
          setPendingEdits(journalSize(current.editJournal))
          const note =
            patch.scale !== undefined
              ? t('appPrintScaleNote', { scale: patch.scale })
              : t(removed ? 'appBreakRemoved' : 'appBreakInserted')
          setMessage(t('appPageSetupRecorded', { note }))
          // The dragged line is one of the layers this replaces.
          setTimeout(() => installPageBreakLayers(sheetId), 0)
        },
      ),
    )
  }

  function refreshPageBreakPreview(): void {
    for (const sheetId of pageBreakPreviewSheets) installPageBreakLayers(sheetId)
    refreshPrintAreaMarkers()
  }

  function disposePrintAreaMarkers(sheetId: string): void {
    const layers = printAreaLayersRef.current.get(sheetId) ?? []
    printAreaLayersRef.current.delete(sheetId)
    for (const layer of layers) {
      try {
        layer.dispose()
      } catch {
        // The float layer already died with a closed workbook.
      }
    }
  }

  /// (Re)installs the dashed print-area boundaries of one sheet (Normal view
  /// feedback for 打印区域 — the PDF export always honored them silently).
  function installPrintAreaMarkers(sheetId: string): void {
    const runtime = univerRef.current
    const state = lazyWorkbookRef.current
    const worksheet = runtime?.univerAPI.getActiveWorkbook()?.getSheetBySheetId(sheetId)
    if (!runtime || !state || !worksheet) return
    disposePrintAreaMarkers(sheetId)
    const fileSheet = state.file.sheets.find((sheet) => sheet.id === sheetId)
    const ops = state.editJournal.structuralOps.get(sheetId) ?? []
    const setup = resolveEffectivePageSetup(
      state.editJournal.pageSetup.get(sheetId) ?? {},
      state.sheetFilePageSetups.get(sheetId) ?? null,
      {
        ...(fileSheet?.printArea === undefined ? {} : { printArea: fileSheet.printArea }),
        ...(fileSheet?.printTitles === undefined ? {} : { printTitles: fileSheet.printTitles }),
      },
      ops,
    )
    if (setup.printAreas.length === 0) return
    const layers: { dispose(): void }[] = []
    for (const area of setup.printAreas) {
      try {
        printAreaIdRef.current += 1
        layers.push(
          ...installPrintAreaMarker(
            runtime,
            worksheet,
            parseRange(area),
            `print-area-${printAreaIdRef.current}`,
          ),
        )
      } catch {
        // Unparsable area string: skip the marker, keep the others.
      }
    }
    if (layers.length > 0) printAreaLayersRef.current.set(sheetId, layers)
  }

  /// Refresh markers wherever they exist, plus the active sheet (it may have
  /// just gained or cleared its area via the Page Layout commands).
  function refreshPrintAreaMarkers(): void {
    const active = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    const ids = new Set([...printAreaLayersRef.current.keys()])
    if (active !== undefined) ids.add(active)
    for (const sheetId of ids) installPrintAreaMarkers(sheetId)
  }

  function togglePageBreakPreview(): void {
    const state = lazyWorkbookRef.current
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    const sheetId = worksheet?.getSheetId()
    if (!state || !sheetId) {
      setMessage(t('appPageSetupNeedsFile'))
      return
    }
    if (pageBreakPreviewSheets.has(sheetId)) {
      disposePageBreakLayers(sheetId)
      setPageBreakPreviewSheets((sheets) => {
        const next = new Set(sheets)
        next.delete(sheetId)
        return next
      })
      setMessage(t('appPageBreakPreviewOff'))
      return
    }
    if (effectivePageBreaks(state, sheetId) === null) {
      setMessage(t('appBreaksNeedIndexed'))
      return
    }
    installPageBreakLayers(sheetId)
    setPageBreakPreviewSheets((sheets) => new Set(sheets).add(sheetId))
    setMessage(t('appPageBreakPreviewOn'))
  }

  /**
   * The pictures put into notes this session, so the pane can show them
   * before the save writes them into the file.
   */
  function pendingNotePictures(): PendingNotePicture[] {
    const journal = lazyWorkbookRef.current?.editJournal
    if (!journal) return []
    return journal.notePictures.map((entry) => ({
      sheetId: entry.sheetId,
      row: entry.row,
      column: entry.column,
      dataUrl: entry.picture?.dataUrl ?? null,
    }))
  }

  /** The note's picture at a cell — what the file has merged with what this
   *  session's journal carries, the same merge the pictures pane shows. */
  function notePictureAt(sheetId: string, row: number, column: number): NotePicture | undefined {
    return collectNotePictures(workbookFileRef.current, pendingNotePictures()).find(
      (entry) => entry.sheetId === sheetId && entry.row === row && entry.column === column,
    )
  }

  /** App-scope refs/state bundle for the extracted ribbon dispatcher (ribbon-actions.ts). */
  function ribbonContext(): RibbonCommandContext {
    return {
      univerRef,
      lazyWorkbookRef,
      runOps: runUiOps,
      traceArrowsRef,
      sparklineDisposablesRef,
      sparklineTimerRef,
      chartEditRef,
      shapeEditRef,
      refreshSelectionFormatRef,
      applyZoom: (percent) => applyZoomRef.current(percent),
      selectedVisual,
      selectedChart,
      setMessage,
      setChartDialog,
      setSymbolDialogOpen,
      setScreenshotDialogOpen,
      setIconsDialogOpen,
      setEquationDialogOpen,
      setChartDesignerOpen,
      openRecommendedCharts: () => {
        void handleRecommendedChartsImpl(visualContext()).then((result) => {
          if (result) setRecommendedCharts(result)
        })
      },
      setPendingEdits,
      visualContext,
      dataToolsContext,
      tableDesignContext,
      visualArrangeContext,
      pivotContext,
      handlePageLayoutCommand: (rest) => handlePageLayoutCommandImpl(pageLayoutContext(), rest),
      handleExportPdf: () => handleExportPdfImpl(pageLayoutContext()),
    }
  }

  const functionArgumentsHost = useMemo(
    () =>
      createFunctionArgumentsHost(
        () => univerRef.current,
        () => t('appWorkbookNotReady'),
        () => {
          const file = lazyWorkbookRef.current?.file
          return file && !file.needsSaveAs && file.csvPath === undefined ? file.sessionId : null
        },
      ),
    [],
  )
  const isCellEditing = useCallback((): boolean => {
    const workbook = univerRef.current?.univerAPI.getActiveWorkbook() as
      { isCellEditing?(): boolean } | null | undefined
    return workbook?.isCellEditing?.() === true
  }, [])

  async function readPasteSpecialSourceFromRuntime(): Promise<PasteSpecialSource> {
    const runtime = univerRef.current
    return runtime ? readPasteSpecialSource(runtime) : { kind: 'none' }
  }

  async function handlePasteSpecial(
    source: PasteSpecialSource,
    options: PasteSpecialOptions,
  ): Promise<string | null> {
    const runtime = univerRef.current
    if (!runtime) return t('dlgPasteSpecialNothing')
    const result = await applyPasteSpecial(runtime, source, options)
    if (result.ok) return null
    return t(
      result.reason === 'out-of-bounds'
        ? 'dlgPasteSpecialOutOfBounds'
        : result.reason === 'no-selection'
          ? 'dlgPasteSpecialNoSelection'
          : 'dlgPasteSpecialNothing',
    )
  }

  /// A clicked ribbon button keeps DOM focus, so arrow-key cell navigation
  /// dies until the user clicks the grid — Excel hands the keyboard straight
  /// back. Only the button that issued the command is sent back: text fields
  /// commit on blur (focus is already moving on, e.g. Tab to the next box) and
  // <main inert> that guarded the load is still in the DOM until React commits,
  // and an inert subtree refuses focus. The shell also hands webContents focus
  // to an adopted spare asynchronously, so the document may not have focus yet.
  function focusSheetGrid(framesLeft = 10): void {
    const runtime = univerRef.current
    if (!runtime) return
    if (!document.hasFocus()) {
      window.addEventListener('focus', () => focusSheetGrid(), { once: true })
      return
    }
    const active = document.activeElement
    const chromeHoldsFocus =
      active !== null &&
      active !== document.body &&
      active.isConnected &&
      !active.closest('#univer-container')
    if (chromeHoldsFocus) return
    const editor = document.querySelector<HTMLElement>('#univer-container [contenteditable="true"]')
    if (editor?.closest('[inert]') && framesLeft > 0) {
      requestAnimationFrame(() => focusSheetGrid(framesLeft - 1))
      return
    }
    runtime.univer.__getInjector().get(ILayoutService).focus()
    if (editor && document.activeElement !== editor) editor.focus()
  }

  /// the More Colors native input applies live while its picker stays open.
  /// Two frames let a dialog or panel the command opened claim focus first.
  function handleRibbonCommandFromRibbon(command: string): void {
    const source = document.activeElement
    handleRibbonCommand(command)
    if (!(source instanceof HTMLElement) || !source.closest('[data-ribbon-body]')) return
    if (source.matches('input, select, textarea, [contenteditable="true"]')) return
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const active = document.activeElement
        // a palette swatch unmounts when the popover closes, dropping focus to body
        const dropped = !source.isConnected && (active === null || active === document.body)
        if (active !== source && !dropped) return
        source.blur()
        focusSheetGrid()
      }),
    )
  }

  // The workbook's refreshable web queries: the list is read from the package
  // (the renderer never scans it) and each entry carries the sheet and range
  // its rows fill — the destination Excel writes, not the queryTable's own.
  useEffect(() => {
    const sessionId = workbookFile?.sessionId
    if (!sessionId) {
      setQueryConnections([])
      return
    }
    let cancelled = false
    void window.desktopApi
      .listWorkbookConnections({ sessionId })
      .then((result) => {
        if (!cancelled) setQueryConnections(result.connections)
      })
      .catch(() => {
        if (!cancelled) setQueryConnections([])
      })
    return () => {
      cancelled = true
    }
  }, [workbookFile?.sessionId])

  /**
   * Refresh one query: main resolves the URL from the workbook and fetches the
   * table through the SSRF gate, then the plan turns it into grid values for
   * the range the query fills. Numbers go in as numbers (Excel's web query
   * does the same — a SUM over a text copy would read zeros), and the whole
   * writable region is written so cells a shrinking answer no longer fills are
   * cleared instead of keeping stale rows. A ListObject's header cells are
   * preserved: Excel repairs the whole table when a header cell differs from
   * its column name, so the fetched page's header row never overwrites them.
   */
  async function refreshQueryConnection(connectionId: string): Promise<void> {
    const connection = queryConnections.find((c) => c.id === connectionId)
    const sessionId = workbookFile?.sessionId
    const runtime = univerRef.current
    if (!connection || !sessionId || !runtime) return
    setMessage(t('appQueryRefreshing', { name: connection.name }))
    try {
      const table = await window.desktopApi.refreshWorkbookConnection({
        sessionId,
        connectionId: connection.id,
      })
      const target = a1RangeToTarget(connection.range, connection.sheetName)
      const worksheet = target
        ? runtime.univerAPI.getActiveWorkbook()?.getSheetByName(connection.sheetName)
        : undefined
      if (!target || !worksheet) throw new Error('The query has no target range.')
      if (table.headers.length === 0 && table.rows.length === 0) {
        throw new Error('The query returned no rows.')
      }
      const plan = planTableRefresh(target, table, {
        headerRows: connection.headerRows,
        totalsRows: connection.totalsRows,
        hasTable: connection.hasTable,
      })
      // Only the writable region is touched: a ListObject's header row and
      // totals row stay exactly as they were.
      if (plan.values.length > 0) {
        const matrix: ICellData[][] = plan.values.map((row) =>
          row.map((value) => ({ v: value, f: null, si: null, p: null })),
        )
        worksheet
          .getRange(plan.startRow, target.startColumn, plan.values.length, target.width)
          .setValues(matrix)
      }
      // Growing the destination range is out of scope: say so rather than drop
      // the extra rows silently.
      if (plan.droppedRows > 0) {
        setMessage(
          t('appQueryRefreshedClipped', {
            name: connection.name,
            rows: table.rows.length,
            dropped: plan.droppedRows,
          }),
        )
      } else {
        setMessage(t('appQueryRefreshed', { name: connection.name, rows: table.rows.length }))
      }
    } catch {
      setMessage(t('appQueryRefreshFailed', { name: connection.name }))
    }
  }

  function handleRibbonCommand(command: string): void {
    if (command.startsWith('query-refresh:')) {
      void refreshQueryConnection(command.slice('query-refresh:'.length))
      return
    }
    if (command === 'workbook-change-password') {
      if (lazyWorkbookRef.current?.file.passwordProtected) {
        setChangeWorkbookPasswordOpen(true)
      }
      return
    }
    if (command === 'watch-window') {
      setWatchOpen((open) => !open)
      return
    }
    if (command === 'external-links-panel') {
      setLinksOpen((open) => !open)
      return
    }
    if (command === 'toggle-page-break-preview') {
      togglePageBreakPreview()
      return
    }
    if (command === 'view-normal' || command === 'view-page-break-preview') {
      setPageLayoutView(false)
      const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
      const previewOn = worksheet ? pageBreakPreviewSheets.has(worksheet.getSheetId()) : false
      if (previewOn !== (command === 'view-page-break-preview')) togglePageBreakPreview()
      return
    }
    if (command === 'view-page-layout') {
      const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
      if (worksheet && pageBreakPreviewSheets.has(worksheet.getSheetId())) togglePageBreakPreview()
      // a split is a Normal-view arrangement: Page Layout shows whole pages
      splitRef.current?.end()
      setPageLayoutResult(null)
      setPageLayoutView(true)
      return
    }
    if (command === 'toggle-ruler') {
      setShowRuler((on) => !on)
      return
    }
    if (command === 'toggle-split') {
      splitRef.current?.toggle()
      return
    }
    if (command === 'toggle-cross-highlight') {
      const next = !crossHighlightVisible
      setCrossHighlightVisible(next)
      storeCrossHighlightPreference(next)
      setMessage(t(next ? 'appCrossHighlightOn' : 'appCrossHighlightOff'))
      return
    }
    if (command === 'toggle-formula-bar') {
      const next = !formulaBarVisible
      document.getElementById('univer-container')?.classList.toggle('formula-bar-hidden', !next)
      setFormulaBarVisible(next)
      setMessage(t(next ? 'appFormulaBarShown' : 'appFormulaBarHidden'))
      return
    }
    if (command === 'spell-check') {
      // the preference gates the whole feature: F7 and the Review button both
      // land here, so a disabled checker is one consistent answer everywhere
      if (!spellcheckOn) {
        setMessage(t('appSpellOff'))
        return
      }
      setSpellDialogOpen(true)
      return
    }
    if (command === 'spellcheck-toggle') {
      const next = !spellcheckOn
      setSpellcheckOn(next)
      storeSpellcheckEnabled(next)
      setMessage(t(next ? 'appSpellOn' : 'appSpellOff'))
      return
    }
    const runtime = univerRef.current
    if (command === 'calc-mode:auto' || command === 'calc-mode:manual') {
      if (!runtime) return
      const manual = command === 'calc-mode:manual'
      setManualCalculation(runtime, manual)
      setCalcManual(manual)
      // Excel recalculates when flipping back to automatic.
      if (!manual) calculateNow(runtime)
      setMessage(t(manual ? 'appCalcManualOn' : 'appCalcAutoOn'))
      return
    }
    if (command === 'calculate-now' || command === 'calculate-sheet') {
      if (!runtime) return
      if (command === 'calculate-now') calculateNow(runtime)
      else calculateSheet(runtime)
      setMessage(t('appRecalculated'))
      return
    }
    handleRibbonCommandImpl(ribbonContext(), command)
  }

  /// Adds every cell of the active selection (capped — a whole-column
  /// selection must not spawn a million watches) that isn't watched yet.
  function addWatchSelection(): void {
    const workbook = univerRef.current?.univerAPI.getActiveWorkbook()
    const worksheet = workbook?.getActiveSheet()
    const selection = workbook?.getActiveRange()?.getRange()
    if (!workbook || !worksheet || !selection) return
    const sheetId = worksheet.getSheetId()
    const seen = new Set(watchCells.map(watchKey))
    const added: WatchCell[] = []
    const CAP = 20
    outer: for (let row = selection.startRow; row <= selection.endRow; row += 1) {
      for (let column = selection.startColumn; column <= selection.endColumn; column += 1) {
        if (added.length >= CAP) break outer
        const cell = { sheetId, row, column }
        if (!seen.has(watchKey(cell))) added.push(cell)
      }
    }
    if (added.length > 0) setWatchCells([...watchCells, ...added])
  }

  function resolveWatch(cell: WatchCell): WatchRowValue | null {
    const workbook = univerRef.current?.univerAPI.getActiveWorkbook()
    const worksheet = workbook?.getSheetBySheetId(cell.sheetId)
    if (!worksheet) return null
    const range = worksheet.getRange(cell.row, cell.column, 1, 1)
    return {
      sheetName: worksheet.getSheetName(),
      value: range.getDisplayValue() ?? '',
      formula: range.getFormula() ?? '',
    }
  }

  function selectionStyle(
    range: NonNullable<ReturnType<ActiveWorkbook['getActiveRange']>>,
  ): IStyleData {
    // Resolves interned style references and merges row/col/sheet styles —
    // raw getCellData().s can be a style-id string with no fields on it.
    return range.getCellStyleData() ?? {}
  }

  function anchorCellValue(): number | string | null {
    try {
      const value = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveRange()?.getValue()
      return typeof value === 'number' || typeof value === 'string' ? value : null
    } catch {
      return null
    }
  }

  /// Moves the run's scope in the ref and in state together: the ref is read
  /// mid-run by getActiveSheetInfo, the state is what the chip renders, and a
  /// chip fed from anything else would drift from the run it describes.
  function setAiRunScope(scope: FrozenSelection | null | undefined): void {
    aiRunScopeRef.current = scope
    setAiRunScopeState(scope)
  }

  /// Data extent of a sheet, floored by the file's own used range: cells stream
  /// into Univer lazily, so getLastRow/getLastColumn undercount a sheet the user
  /// has not scrolled through yet. The floor comes from the same screen-space
  /// extent the AI's workbook context reports, so the chip's range and the data
  /// area the model is told about survive inserted or deleted rows together.
  function sheetDataExtent(worksheet: UniverWorksheet): DataExtent {
    const state = lazyWorkbookRef.current
    const fileExtent = state ? lazySheetScreenExtent(state, worksheet.getSheetId()) : null
    return {
      lastRow: Math.max(worksheet.getLastRow(), (fileExtent?.rows ?? 0) - 1),
      lastColumn: Math.max(worksheet.getLastColumn(), (fileExtent?.columns ?? 0) - 1),
    }
  }

  /// Nulls the key too, so re-selecting the same range later still re-arms the
  /// chip instead of being mistaken for an unchanged selection.
  function clearAiScope(): void {
    aiScopeKeyRef.current = null
    setAiScope(null)
    setAiScopeDismissed(false)
  }

  /// Keeps the AI composer's scope chip in sync with the grid selection. Only a
  /// multi-cell range becomes a scope; moving to a different range re-arms a
  /// chip the user had dismissed, so a fresh drag means a fresh scope.
  function refreshAiScope(range: NonNullable<ReturnType<ActiveWorkbook['getActiveRange']>>): void {
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    const sheetId = worksheet?.getSheetId()
    let bounds: IRange
    try {
      bounds = range.getRange()
    } catch {
      // a disposing workbook or a stale cross-sheet range can race the read
      return
    }
    const multiCell = bounds.endRow > bounds.startRow || bounds.endColumn > bounds.startColumn
    if (!multiCell || !worksheet || !sheetId) {
      clearAiScope()
      return
    }
    let scope: FrozenSelection
    try {
      const extent = sheetDataExtent(worksheet)
      const clamped = clampBoundsToExtent(bounds, extent, {
        rowCount: worksheet.getMaxRows(),
        columnCount: worksheet.getMaxColumns(),
      })
      // Display text, so a date header names itself rather than its serial.
      const columns = columnScopeHeaders(clamped, extent, (column) =>
        String(worksheet.getRange(0, column, 1, 1).getDisplayValue() ?? ''),
      )
      scope = { a1: boundsToA1(clamped), sheetId, ...(columns ? { columns } : {}) }
    } catch {
      // same disposing-workbook race as above, now over the extent/header reads
      return
    }
    // Keyed on the clamped range: two whole-column drags of different heights
    // are the same scope, and re-selecting one must not re-arm a dismissed chip.
    const key = `${sheetId}!${scope.a1}`
    if (aiScopeKeyRef.current === key) return
    aiScopeKeyRef.current = key
    setAiScope(scope)
    setAiScopeDismissed(false)
  }

  refreshSelectionFormatRef.current = () => {
    let range: ReturnType<ActiveWorkbook['getActiveRange']> | undefined
    try {
      range = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveRange()
    } catch {
      // Sheet changes briefly retain the previous sheet's selection. If that
      // row or column is outside the new sheet, Univer rejects the stale
      // range; the next selection event will refresh the ribbon normally.
      return
    }
    if (!range) {
      setSelectionFormat(null)
      setSelectedTable(null)
      setActiveCellA1('')
      setPivotSelectionKey(null)
      clearAiScope()
      return
    }
    setActiveCellA1(`${columnLetter(range.getColumn())}${range.getRow() + 1}`)
    setPivotSelectionKey(pivotSelectionKeyImpl(pivotContext()))
    const tableEcho = selectedTableEcho(tableDesignContext())
    setSelectedTable((previous) =>
      selectedTableEquals(previous, tableEcho) ? previous : tableEcho,
    )
    refreshAiScope(range)
    let pattern: string
    try {
      pattern = range.getNumberFormat()
    } catch {
      // A disposing workbook can race the read; keep the last echo.
      return
    }
    const next = toSelectionFormat(selectionStyle(range), pattern, selectionLinkTarget(range))
    setSelectionFormat((previous) => (selectionFormatEquals(previous, next) ? previous : next))
  }

  function selectionLinkTarget(
    range: NonNullable<ReturnType<ActiveWorkbook['getActiveRange']>>,
  ): string | null {
    const state = lazyWorkbookRef.current
    const sheetId = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    if (!state || !sheetId) return null
    const row = range.getRow()
    const column = range.getColumn()
    const journaled = hyperlinkEditAt(state.editJournal, sheetId, row, column)
    if (journaled !== undefined) return journaled
    return state.hyperlinkTargets.get(sheetId)?.get(`${row}:${column}`) ?? null
  }

  // adapted: upstream's `continueChat` keyed on the legacy single-conversation
  // chatContinuesRef, which this fork's conversation pool replaced — the pool
  // keeps the session's conversation via sessionId, so nothing to flag here.
  function notifyPreviewWait(): void {
    const now = Date.now()
    if (now - lastPreviewToast.current < 800) return
    lastPreviewToast.current = now
    const activeSheetId = univerRef.current?.univerAPI
      .getActiveWorkbook()
      ?.getActiveSheet()
      ?.getSheetId()
    const failed =
      activeSheetId && lazyWorkbookRef.current?.metadataScanFailedSheets?.has(activeSheetId)
    showToast(t(failed ? 'appReadOnlyMetadataFailed' : 'appReadOnlyIndexing'), 'info', 'top-right')
  }

  function syncProgressivePreview(sheetId: string): void {
    const state = lazyWorkbookRef.current
    const runtime = univerRef.current
    const workbook = runtime?.univerAPI.getActiveWorkbook()
    if (!runtime || !workbook || !state || workbook.getId() !== `file-${state.file.sha256}`) {
      setProgressivePreview(null)
      return
    }
    const preview =
      lazySheetMeta(state, sheetId)?.progressive === true && !state.sheetProtections.has(sheetId)
    if (preview && previewLock.current !== workbook.getId()) {
      setProgressivePreviewEditable(runtime, workbook, false)
      previewLock.current = workbook.getId()
    } else if (!preview && previewLock.current === workbook.getId()) {
      setProgressivePreviewEditable(runtime, workbook, true)
      previewLock.current = null
    }
    setProgressivePreview(
      !preview
        ? null
        : state.metadataScanFailedSheets?.has(sheetId)
          ? 'appReadOnlyMetadataFailed'
          : 'appReadOnlyIndexing',
    )
  }

  function loadProgressiveSheetIndexes(
    runtime: UniverRuntime,
    state: LazyWorkbookState,
    sheetId: string,
  ): void {
    const current = () =>
      lazyWorkbookRef.current === state &&
      runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId() === sheetId
    if (!current()) return
    void loadRowOutlines(state, lazyWorkbookRef, sheetId)
    setTimeout(() => {
      if (!current()) return
      if (formulaClosureStatus(state, sheetId) === 'unavailable') {
        queueFormulaRecalc(runtime, lazyWorkbookRef, setMessage)
      } else {
        void activateFormulaClosure(runtime, lazyWorkbookRef, setMessage)
      }
    }, 1500)
  }

  async function openLazyWorkbook(
    opened: WorkbookFile,
    opts?: { continueChat?: boolean; onInitialRangeLoaded?: () => void },
  ): Promise<boolean> {
    if (!(await commitActiveEditor())) return false
    await untilCellFontsLoaded(registerCellFontAliases(workbookFontFamilies(opened)))
    const selected: WorkbookFile = {
      ...opened,
      visuals: opened.visuals.map((visual) =>
        visual.kind === 'chart' && visual.chart !== undefined
          ? { ...visual, chart: withDefaultBarLabels(visual.chart) }
          : visual,
      ),
    }
    const cellCounts = workbookCellCounts(selected.sheets)
    const progressive = selected.sheets.some((sheet) => sheet.progressive)
    // `<calcPr fullCalcOnLoad="1"/>`: the file declares its cached formula
    // results stale, so the engine has to hold the formulas to show the numbers
    // the file means — otherwise the session displays the caches the file just
    // called out of date. The recalculation budget still applies.
    const recalcOnLoad =
      selected.fullCalcOnLoad === true &&
      !recalcOverBudgetAtOpen(selected.fileBytes, cellCounts.gridCells)
    let initialViewportReady = false
    function scheduleProgressiveFullLoad(): void {
      if (
        !initialViewportReady ||
        !progressiveFullLoadMode(state.file.sheets, state.file.fullCalcOnLoad === true)
      )
        return
      const load = (): void => {
        const runtime = univerRef.current
        if (!runtime || lazyWorkbookRef.current !== state || state.flags.preloadComplete) return
        if (isCellEditing()) {
          setTimeout(load, AUTO_FULL_LOAD_DELAY_MS)
          return
        }
        void startProgressiveFullLoad(runtime, lazyWorkbookRef, state, setMessage)
      }
      setTimeout(load, AUTO_FULL_LOAD_DELAY_MS)
    }
    setWorkbookFile(selected)
    // Calculation mode is workbook state: the next file starts automatic,
    // in the engine and in the menu alike.
    resetCalculationMode(univerRef.current)
    setCalcManual(false)
    // Values verified against the previous workbook mean nothing for this one.
    clearVerifiedFormulaValues()
    const previous = lazyWorkbookRef.current
    if (previous) {
      clearLazyState(previous)
      void window.desktopApi.closeWorkbook(previous.file.sessionId).catch(() => undefined)
    }
    if (demoVisualInstallTimerRef.current) {
      clearTimeout(demoVisualInstallTimerRef.current)
      demoVisualInstallTimerRef.current = null
    }
    disposeVisuals(demoVisualDisposablesRef.current)
    demoVisualDisposablesRef.current = []
    // The preview's float layers belong to the closed workbook's sheets.
    for (const sheetId of [...pageBreakLayersRef.current.keys()]) disposePageBreakLayers(sheetId)
    for (const sheetId of [...printAreaLayersRef.current.keys()]) disposePrintAreaMarkers(sheetId)
    setPageBreakPreviewSheets(new Set())
    const state: LazyWorkbookState = {
      file: selected,
      generation: Date.now(),
      loadedRanges: new Map(),
      streamAliases: new Map(),
      loadingKeys: new Map(),
      retryTimers: new Map(),
      appliedMerges: new Map(),
      appliedRowKeys: new Map(),
      measuredWrapRows: new Map(),
      rowColStyleKeys: new Map(),
      sheetProtections: new Map(
        selected.sheets.flatMap(({ id, protection }) =>
          protection ? [[id, fileSheetProtection(protection.sheetProtection)] as const] : [],
        ),
      ),
      sheetPageBreaks: new Map(),
      sheetFilePageSetups: new Map(),
      sheetProtectedRanges: new Map(
        selected.sheets.flatMap(({ id, protection }) =>
          protection ? [[id, mapProtectedRanges(protection.protectedRanges, [])] as const] : [],
        ),
      ),
      uninstalledDefinedNames: new Set(),
      appliedCfSheets: new Set(),
      appliedFilterSheets: new Set(),
      appliedDvSheets: new Set(),
      decorationsPendingSheets: new Set(),
      ...(progressive
        ? {
            deferredSparklines: new Map(),
            metadataScanFailedSheets: new Set(),
            onMetadataScanFailed: (sheetId: string) => {
              if (lazyWorkbookRef.current !== state) return
              const active = univerRef.current?.univerAPI
                .getActiveWorkbook()
                ?.getActiveSheet()
                ?.getSheetId()
              if (active === sheetId) syncProgressivePreview(sheetId)
            },
            onProgressiveSheetReady: (sheetId: string) => {
              const runtime = univerRef.current
              if (!runtime || lazyWorkbookRef.current !== state) return
              const active = runtime.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
              if (active !== sheetId) return
              syncProgressivePreview(sheetId)
              if (state.deferredSparklines?.get(sheetId)?.length) {
                queueSparklineInstall(
                  runtime,
                  lazyWorkbookRef,
                  sparklineDisposablesRef,
                  sparklineTimerRef,
                )
              }
            },
            onProgressiveCountsChanged: (recalcFitsBudget: boolean) => {
              if (lazyWorkbookRef.current !== state) return
              setWorkbookFile((file) =>
                file && lazyWorkbookRef.current === state
                  ? { ...file, sheets: state.file.sheets }
                  : file,
              )
              scheduleProgressiveFullLoad()
              const runtime = univerRef.current
              if (initialViewportReady && recalcFitsBudget && runtime) {
                queueFormulaRecalc(runtime, lazyWorkbookRef, setMessage)
              }
            },
          }
        : {}),
      hyperlinkTargets: new Map(),
      frozenStripKeys: new Map(),
      frozenRowStripKeys: new Map(),
      filterOrigins: new Map(),
      restoredFilterSpans: new Map(),
      showFormulaSheets: new Set(
        selected.sheets.filter((sheet) => sheet.showFormulas).map((sheet) => sheet.id),
      ),
      formulaMode: !progressive && opensInFormulaMode(cellCounts, recalcOnLoad),
      editJournal: createEditJournal(),
      flags: { preloadComplete: false, preloadRunning: false },
      closure: {
        status: 'idle',
        pinned: new Map(),
        ...(progressive ? { bySheet: new Map() } : {}),
      },
      formulaText: new Map(),
      formulaTextTruncated: new Set(),
      sharedFormulaGroups: new Map(),
      cachedFormulaValues: new Map(),
      pivotDefinitions: new Map(),
      hiddenFileRows: new Map(),
      hiddenRowsCoveredThrough: new Map(),
      outline: new Map(),
      recalc: {
        timer: null,
        generation: 0,
        failures: 0,
        engineOverBudget: recalcOverBudgetAtOpen(selected.fileBytes, cellCounts.gridCells),
        formulaCells: new Map(),
        overlay: new Map(),
        externalOverlay: new Map(),
        incompleteRuns: new Set(),
        follow: new Map(),
        running: false,
        lastRunAt: 0,
      },
    }
    // Column outline levels arrive with the sheet metadata; seed them now.
    for (const sheet of selected.sheets) {
      for (const columnWidth of sheet.columnWidths) {
        if (columnWidth.outlineLevel === undefined && !columnWidth.collapsed) continue
        const cols = sheetOutline(state, sheet.id).cols
        const endColumn = Math.min(columnWidth.endColumn, sheet.columnCount - 1)
        for (let column = columnWidth.startColumn; column <= endColumn; column += 1) {
          cols.set(column, {
            level: columnWidth.outlineLevel ?? 0,
            collapsed: columnWidth.collapsed ?? false,
          })
        }
      }
    }
    lazyWorkbookRef.current = state
    if (!progressive) void loadRowOutlines(state, lazyWorkbookRef)
    // The cells the reader withheld, read once per open: every read tool asks
    // about cells, so a lazy read would either cost an archive read per call or
    // leave a window in which the model sees the real values. The next workbook
    // starts from nothing until its own read lands, and a part that exists but
    // cannot be read withholds everything rather than nothing — see
    // ai/redact-load.ts.
    redactionIndexRef.current = null
    redactionStatesRef.current = []
    loadedRedactionStatesRef.current = null
    void window.desktopApi
      .readWorkbookRedactions({ sessionId: selected.sessionId })
      .then((result) => {
        // A superseded session's answer must not install its marks.
        if (lazyWorkbookRef.current !== state) return
        const session = redactionSessionFor(result, getActiveSheetInfo().sheets, t)
        redactionIndexRef.current = session.index
        redactionStatesRef.current = result.status === 'ok' ? result.states : []
        watchStructuralEditsForMarks()
        // What the file holds is the baseline a later edit is measured against;
        // an unreadable part has no baseline, and saves leave it in place.
        loadedRedactionStatesRef.current =
          result.status === 'unreadable' ? null : redactionStatesRef.current
        const redactionMessage = session.error ?? session.notice
        if (redactionMessage !== null) setMessage(redactionMessage)
      })
      .catch((error: unknown) => {
        if (lazyWorkbookRef.current !== state) return
        // The read itself failed, so the marks are unknown — the same state a
        // damaged part produces, and the same answer: withhold, and say so.
        const reason = error instanceof Error ? error.message : String(error)
        redactionIndexRef.current = redactionSessionFor(
          { status: 'unreadable', error: reason },
          [],
          t,
        ).index
        setMessage(reason)
      })
    // Pivot definitions load eagerly so refresh (a synchronous apply step)
    // never waits on IPC. Best effort: a failed parse just disables refresh.
    // Once they are in, the file's own slicer/timeline controls restore
    // against them (they need the field/member tables to rebuild panels).
    const pivotDefinitionLoads: Promise<void>[] = []
    for (const sheet of selected.sheets) {
      for (const pivot of sheet.pivotTables) {
        if (pivot.cachePath === null) continue
        pivotDefinitionLoads.push(
          window.desktopApi
            .readPivotDefinition({
              sessionId: selected.sessionId,
              path: pivot.path,
              cachePath: pivot.cachePath,
            })
            .then((definition) => {
              if (lazyWorkbookRef.current === state) {
                state.pivotDefinitions.set(pivot.path, definition)
              }
            })
            .catch(() => undefined),
        )
      }
    }
    void Promise.all(pivotDefinitionLoads)
      .then(() => window.desktopApi.readSlicerState({ sessionId: selected.sessionId }))
      .then((entries) => {
        if (lazyWorkbookRef.current !== state || entries.length === 0) return
        const restored = restoreSlicerPanels(state, entries)
        setSlicers(restored)
      })
      .catch(() => undefined)
    // Dev-only diagnosis hooks: e2e drivers dump journal state and dispatch
    // Univer commands (drag interactions are hard to synthesize over CDP).
    if (import.meta.env.DEV) {
      ;(window as unknown as Record<string, unknown>).__journal = state.editJournal
      ;(window as unknown as Record<string, unknown>).__lazyState = state
      ;(window as unknown as Record<string, unknown>).__univerRuntime = univerRef.current
      ;(window as unknown as Record<string, unknown>).__univerAPI = univerRef.current?.univerAPI
      // Drivers exercise the AI tool layer (get_workbook_context /
      // aggregate_range / propose_operations) without an LLM in the loop.
      ;(window as unknown as Record<string, unknown>).__workbookSkill =
        createWorkbookSkill(sheetsSkillDeps())
      // Ribbon commands by wire name, so UI-path drivers need no DOM clicks.
      ;(window as unknown as Record<string, unknown>).__ribbonCommand = handleRibbonCommand
    }
    // Built-app e2e hook, off by default: the preload exposes
    // __chaofficeDebugHooks only when GENOFFICE_DEBUG_HOOKS=1 (scroll/freeze
    // drivers read Univer's render state through the Facade).
    if ((window as unknown as Record<string, unknown>).__chaofficeDebugHooks === true) {
      ;(window as unknown as Record<string, unknown>).__chaofficeDebug = {
        univerAPI: univerRef.current?.univerAPI,
        findReplaceService: univerRef.current?.univer.__getInjector().get(IFindReplaceService),
        // ground truth for typing-into-the-adopted-spare failures: the
        // shortcut gate is these context bits plus the focused unit, and a
        // null focusedUnit is exactly the state where character keys die
        // while Enter/arrows keep working
        focusContext: () => {
          const injector = univerRef.current?.univer.__getInjector()
          const active = document.activeElement as HTMLElement | null
          return {
            focusedUnitId:
              injector?.get(IUniverInstanceService).getFocusedUnit()?.getUnitId() ?? null,
            activeWorkbookId: univerRef.current?.univerAPI.getActiveWorkbook()?.getId() ?? null,
            activeUComp: active?.dataset?.uComp ?? null,
            docHasFocus: document.hasFocus(),
          }
        },
      }
    }
    setRevision(0)
    setPreview(null)
    lazyPreviewRef.current = null
    setPendingEdits(0)
    // Slicers/timelines belong to the previous workbook's session only;
    // switching files invalidates them. The file's own controls are restored
    // below, once the pivot definitions they bind to have loaded.
    setSlicers([])
    setSlicerPicker(null)
    setTimelines([])
    setTimelinePicker(null)
    slicersDirtyRef.current = false
    removedSlicerPartsRef.current = []
    disposeVisuals(visualDisposablesRef.current)
    const previousRuntime = univerRef.current
    const previousWorkbook = previousRuntime?.univerAPI.getActiveWorkbook()
    if (previousRuntime && previousWorkbook && previewLock.current === previousWorkbook.getId()) {
      setProgressivePreviewEditable(previousRuntime, previousWorkbook, true)
    }
    previewLock.current = null
    setProgressivePreview(null)
    installingFileSkeleton.current = progressive
    try {
      loadWorkbookSkeleton(univerRef.current, selected)
    } finally {
      installingFileSkeleton.current = false
    }
    applyWorkbookNotes(univerRef.current, selected)
    threadStore.load(selected)
    // a save reopens the same workbook: the user goes on with the comment they were on
    if (!opts?.continueChat) threadPane.close()
    applyDefinedNames(univerRef.current, selected, state)
    const runtime = univerRef.current
    if (runtime) {
      requestAnimationFrame(() => {
        const workbook = runtime.univerAPI.getActiveWorkbook()
        if (!workbook) {
          opts?.onInitialRangeLoaded?.()
          return
        }
        // Register existing file tables under their displayName so Univer
        // renders filter dropdowns and resolves structured references. The
        // journal stays empty for file tables, so failures are swallowed —
        // the data is still usable.
        const tableInstalls: Promise<unknown>[] = []
        const sessionNames = state.editJournal.tableAdds.map((table) => table.name)
        for (const entry of planFileTableRegistrations(selected.sheets, sessionNames)) {
          const ws = workbook.getSheetBySheetId(entry.sheetId)
          if (!ws) continue
          const { tableId, tableName } = entry
          try {
            // File column names must reach Univer, or empty header cells
            // fall back to its locale template ("Column 1" with a space)
            // where Excel shows the table part's names ("Column1").
            const columnOptions = entry.columns
              ? {
                  columns: entry.columns.map((name, columnIndex) => ({
                    id: `${tableId}-col-${columnIndex}`,
                    displayName: name,
                  })),
                }
              : undefined
            const added = ws.addTable(
              tableName,
              entry.range,
              tableId,
              columnOptions as never,
            ) as unknown
            // Univer paints its own lavender default table theme over the
            // cells; file tables carry Excel's real banding in the cell
            // fills (applyTableBanding), so mute the theme to plain.
            tableInstalls.push(
              Promise.resolve(added)
                .then(() =>
                  (
                    ws as unknown as {
                      addTableTheme(id: string, theme: { name: string }): unknown
                    }
                  ).addTableTheme(tableId, { name: `plain-${tableId}` }),
                )
                // Theme muting is cosmetic; the table itself is registered.
                .catch(() => undefined),
            )
          } catch {
            // Best-effort: skip if Univer rejects (e.g. overlapping ranges)
          }
        }
        // Post-save reopen: swap the load-time decoration's undo entries
        // (table/note/name installs are load artifacts, not edits) for the
        // pre-save user history carried across the session swap. Table
        // registration is async and pushes its undo entries (each push also
        // clears the redo stack) only when its command settles — consume
        // strictly after every install, or the artifacts would land on top
        // of the carried history and wipe the carried redos.
        void Promise.allSettled(tableInstalls).then(() => {
          if (lazyWorkbookRef.current !== state) return
          consumePendingUndoCarry(runtime, workbook.getId())
        })
        const worksheet = workbook.getActiveSheet()
        if (!worksheet) return
        // apply the opening sheet's formula view (sheetView/@showFormulas)
        applyShowFormulasView(runtime, state, worksheet.getSheetId())
        setActiveSheetId(worksheet.getSheetId())
        if (progressive) setZoomPercent(percentFromRatio(worksheet.getZoom()))
        syncProgressivePreview(worksheet.getSheetId())
        queueVisualInstall(
          runtime,
          lazyWorkbookRef,
          visualDisposablesRef,
          visualInstallTimerRef,
          chartEditRef,
          chartVectorRef,
          shapeEditRef,
        )
        // A post-save reinstall lands back where the user was; anything else
        // (fresh opens) starts at the active sheet's origin. Falls back to the
        // origin when the stashed sheet no longer exists.
        const restore = viewRestoreRef.current
        viewRestoreRef.current = null
        const restoredSheet = restore ? workbook.getSheetBySheetId(restore.sheetId) : null
        try {
          if (restore && restoredSheet) {
            workbook.setActiveSheet(restoredSheet)
            restoredSheet.getRange(restore.row, restore.column, 1, 1).activate()
            // scrollToCell puts its target at the viewport's top-left, so
            // scroll to the captured viewport origin — not the selection —
            // to reproduce the exact pre-save view.
            restoredSheet.scrollToCell(restore.viewRow, restore.viewColumn)
          } else {
            worksheet.scrollToCell(0, 0)
          }
        } catch {
          // A workbook opened during startup (the shell's queued-open nudge)
          // can land before Univer's Rendered lifecycle registers the scroll
          // render controller, and the facade then throws a redi
          // QuantityCheckError. The fresh view is already at the origin, so
          // skipping the reset is harmless.
        }
        // getVisibleRange lags the jump by a frame (same as name-box goto) —
        // anchor the first stream at the restored cell, not the stale origin.
        const initialRange = loadVisibleRange(
          runtime,
          lazyWorkbookRef,
          restoredSheet ?? worksheet,
          setMessage,
          restore && restoredSheet
            ? { row: restore.viewRow, column: restore.viewColumn }
            : undefined,
          progressive,
        )
        const afterViewport = () => {
          opts?.onInitialRangeLoaded?.()
          // adapted(2026-12-03): 本地打印区标记刷新挂在首屏视口就绪之后（theirs 链保持原样）
          if (!progressive) void refreshPrintAreaMarkers()
          if (progressive) {
            initialViewportReady = true
            scheduleProgressiveFullLoad()
            loadProgressiveSheetIndexes(runtime, state, (restoredSheet ?? worksheet).getSheetId())
            void refreshPrintAreaMarkers()
          }
        }
        void initialRange.then(afterViewport, (error: unknown) => {
          setMessage(error instanceof Error ? error.message : t('appLoadRangeFailed'))
          afterViewport()
        })
        if (state.formulaMode) {
          void startFullLoad(runtime, lazyWorkbookRef, setMessage)
        } else {
          if (!progressive) {
            setTimeout(() => {
              if (lazyWorkbookRef.current === state) {
                void activateFormulaClosure(runtime, lazyWorkbookRef, setMessage)
              }
            }, 1500)
          }
          // A streamed book within the Full Load budget scrolls badly: every
          // viewport past the ±80-row/±8-column buffer waits on a sidecar
          // round-trip before it paints. Print already makes such books
          // resident silently; take the same path unprompted once open and
          // closure activation have settled, and scrolling stops streaming.
          if (!progressive && autoFullLoadsAtOpen(cellCounts)) {
            setTimeout(() => {
              // Guarded: by now another workbook may own the view, and
              // startFullLoad reads the ref — it would load that one instead.
              // A load Print or Load-all already started keeps its own status.
              if (lazyWorkbookRef.current !== state) return
              if (state.flags.preloadComplete || state.flags.preloadRunning) return
              setMessage(t('appFullLoadRunning'))
              void startFullLoad(runtime, lazyWorkbookRef, setMessage)
            }, AUTO_FULL_LOAD_DELAY_MS)
          }
        }
      })
    }
    return true
  }

  async function handleInspectWorkbook(): Promise<void> {
    if (workbookOpeningRef.current) return
    workbookOpeningRef.current = true
    setOpeningWorkbook(true)
    // each open starts fresh: a cancel belongs to the open it happened in
    importCancelledRef.current = false
    const finishOpening = (): void => {
      workbookOpeningRef.current = false
      setOpeningWorkbook(false)
      focusSheetGrid()
    }
    try {
      if (!window.desktopApi) {
        throw new Error(t('appBridgeUnavailable'))
      }
      let selected = await window.desktopApi.selectWorkbook()
      if (!selected) {
        // The import was cancelled, not the file selection: the user picked a
        // file and then stopped the conversion.
        setMessage(importCancelledRef.current ? t('appImportCanceled') : t('appOpenCanceled'))
        finishOpening()
        return
      }
      if ('passwordRequired' in selected) {
        const encryptedPath = selected.path
        let passwordError: string | null = null
        let decryptedWorkbook: WorkbookFile | null = null
        while (decryptedWorkbook === null) {
          const password = await requestEncryptedWorkbookPassword(passwordError)
          if (password === null) break
          try {
            decryptedWorkbook = await window.desktopApi.openEncryptedWorkbook(
              encryptedPath,
              password,
            )
          } catch (error: unknown) {
            passwordError = error instanceof Error ? error.message : t('appOpenFailed')
          }
        }
        selected = decryptedWorkbook
        if (!selected) {
          setMessage(importCancelledRef.current ? t('appImportCanceled') : t('appOpenCanceled'))
          finishOpening()
          return
        }
      }
      if (!(await openLazyWorkbook(selected, { onInitialRangeLoaded: finishOpening }))) {
        finishOpening()
        setMessage(t('appOpenFailed'))
        return
      }
      setEmptyCsvNotice(selected.emptyCsv === true)
      setMessage(selected.emptyCsv ? '' : t('appOpened', { name: selected.name }))
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : t('appOpenFailed'))
    } finally {
      // The success path returns before this: the opening screen must come down
      // once the workbook is up regardless. onInitialRangeLoaded only fires on
      // the no-active-workbook branch — a streamed lazy open (blank backing
      // workbook: 1 row) takes the active branch and never calls it, so the
      // screen would hang forever ("正在打开工作簿…" stuck). A success-path
      // finishOpening is a no-op (workbookOpeningRef already cleared there),
      // and focusSheetGrid is idempotent.
      finishOpening()
    }
  }

  // Upstream weave: commit an open in-cell editor before any save, so the
  // typed text lands in the journal the save reads. A real keydown Enter goes
  // through Univer's own key handling — exactly like a user pressing Enter.
  async function commitActiveEditor(): Promise<boolean> {
    if (!editingCellRef.current) return true
    const editor = document.querySelector<HTMLElement>(
      '#univer-container [contenteditable="true"]',
    )
    if (!editor) return true
    editor.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }),
    )
    // Univer's confirm path fires SheetEditEnded synchronously.
    return !editingCellRef.current
  }

  async function handleSave(
    mode: 'save' | 'save-as' | 'recovery',
    quiet = false,
    explicitTarget?: { path: string; overwrite: boolean },
    defaultName?: string,
    session?: 'keep' | 'reopen',
  ): Promise<SaveOutcome> {
    // Manual and AI saves take the same gate as the timers (保存串行化):
    // a recovery copy written beside a real save would outlive it as a
    // phantom Restore prompt.
    const gate = saveGateRef.current
    if (mode === 'recovery' && gate.busy) return { ok: false }
    return gate.run(async () => {
      if (!(await commitActiveEditor())) return { ok: false }
      return handleSaveImpl(saveContext(), mode, quiet, explicitTarget, defaultName, session)
    })
  }
  async function updateWorkbookPassword(newPassword: string): Promise<string | null> {
    try {
      return await saveGateRef.current.run(async () => {
        if (!(await commitActiveEditor())) return t('appSaveFailed')
        const beforeSave = lazyWorkbookRef.current
        if (!beforeSave?.file.passwordProtected) {
          return t('appWorkbookNotPasswordProtected')
        }

        // Commit all current sheet edits before changing the package password.
        // The sidecar snapshot stays plaintext for this session, while the
        // main process updates the encrypted file atomically on disk.
        const saved = await handleSaveImpl(saveContext(), 'save', true)
        const current = lazyWorkbookRef.current
        if (!current) return t('appWorkbookNotReady')
        if (!saved.ok && journalSize(current.editJournal) > 0) {
          return saved.error ?? t('appSaveFailed')
        }
        if (!current.file.passwordProtected) {
          return t('appWorkbookNotPasswordProtected')
        }

        const result = await window.desktopApi.updateWorkbookPassword(
          current.file.sessionId,
          newPassword,
        )
        const file: WorkbookFile = { ...current.file, ...result }
        lazyWorkbookRef.current = { ...current, file }
        setWorkbookFile(file)
        setMessage(t('appWorkbookPasswordChanged'))
        return null
      })
    } catch (error: unknown) {
      return error instanceof Error ? error.message : t('appSaveFailed')
    }
  }

  /**
   * Ask the model to name this workbook, on request, then open Save As with its
   * answer prefilled.
   *
   * The stem goes into the dialog rather than renaming the file on disk: a
   * workbook that may be open in another window, referenced from a note, or
   * synced is not something to move behind the reader's back. A declined or
   * empty answer leaves the dialog on the workbook's current name, so this is a
   * no-op rather than a failure.
   */
  async function nameWithAi(): Promise<void> {
    const stem = await modelSaveAsName(readContext())
    if (!stem) return
    await handleSave('save-as', false, undefined, stem)
  }
  closeSaveRef.current = async () => {
    const state = lazyWorkbookRef.current
    if (!state || journalSize(state.editJournal) === 0) {
      window.desktopApi?.reportCloseSaveResult?.(true)
      return
    }
    await handleSave('save')
    // handleSave swallows errors into the status bar; a drained journal
    // (fresh state after openLazyWorkbook) is the success signal.
    const after = lazyWorkbookRef.current
    window.desktopApi?.reportCloseSaveResult?.(
      after === null || journalSize(after.editJournal) === 0,
    )
  }
  function sortColumnOptions(): { label: string; colIndex: number }[] {
    const range = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveRange()
    if (!range) return []
    const start = range.getColumn()
    const width = Math.min(range.getWidth(), 26)
    return Array.from({ length: width }, (_, offset) => ({
      label: t('appColumnLabel', { col: columnLabel(start + offset) }),
      colIndex: start + offset,
    }))
  }

  menuActionRef.current = (action) => {
    if (action === 'open') {
      void handleInspectWorkbook()
    } else if (action === 'print') {
      void openPrintPreviewHost(pageLayoutContext()).then(setPrintHost)
    } else if (action === 'export-pdf') {
      void handleExportPdfImpl(pageLayoutContext())
    } else if (action === 'export-csv') {
      void handleExportCsvImpl(csvExportContext(), undefined, {
        neutralizeFormulas: csvNeutralizeFormulasEnabled(),
      })
    } else if (action === 'undo' || action === 'redo') {
      // The shell's own text fields (AI prompt, dialog inputs) keep native
      // text undo; everywhere else ⌘Z means workbook history.
      const active = document.activeElement
      if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
        document.execCommand(action)
      } else if (action === 'undo') {
        void univerRef.current?.univerAPI.undo()
      } else {
        void univerRef.current?.univerAPI.redo()
      }
    } else {
      void handleSave(action)
    }
  }
  handleSaveRef.current = handleSave

  // MCP visible-grid session (planning/mcp-server.md phase 2): the shell pushes
  // read/apply/save commands; they run through the same executors the built-in
  // AI uses. Handlers go through a ref so the bridge never sees stale closures.
  mcpSheetHandlersRef.current = {
    hasWorkbook: () =>
      univerRef.current?.univerAPI.getActiveWorkbook() != null && lazyWorkbookRef.current != null,
    context: () => getActiveSheetInfo(),
    // The MCP read is machine-facing: `value` is the model value, not the
    // rendered text a number format or a narrow column produced. The rendered
    // text rides along as `display` when the two differ, so a caller can still
    // see what the user sees (see modelCellValue).
    readCells: (addresses, sheetId) => {
      const cells = readCellsImpl(readContext(), addresses, sheetId)
      return Object.fromEntries(
        Object.entries(cells).map(([address, cell]) => {
          const value = modelCellValue(cell)
          return [
            address,
            {
              value,
              ...(cell.value !== value ? { display: cell.value } : {}),
              ...(cell.formula === undefined ? {} : { formula: cell.formula }),
            },
          ]
        }),
      )
    },
    sheets: () => getActiveSheetInfo().sheets.map((sheet) => ({ id: sheet.id, name: sheet.name })),
    // The user is watching this grid, so an edit to a sheet the view is not
    // showing would otherwise land invisibly. Switch the tab and bring the
    // first cell of the batch (or the sheet's top-left) into view — the same
    // jump the find bar performs on a hit.
    focusSheet: (sheetId, address) => {
      const runtime = univerRef.current
      if (!runtime) return
      const workbook = runtime.univerAPI.getActiveWorkbook()
      const worksheet = workbook?.getSheetBySheetId(sheetId)
      if (!workbook || !worksheet) return
      focusWorksheet(worksheet, () => {
        if (worksheet.getSheetId() !== workbook.getActiveSheet()?.getSheetId()) {
          workbook.setActiveSheet(worksheet)
        }
      })
      if (address === undefined) return
      try {
        const { row, column } = parseAddress(address)
        void ensureLazyRangeLoaded(
          runtime,
          lazyWorkbookRef,
          worksheet,
          { startRow: row, endRow: row, startColumn: column, endColumn: column },
          setMessage,
        )
        worksheet.getRange(row, column, 1, 1).activate()
      } catch {
        /* the address is malformed, or the workbook closed mid-jump */
      }
    },
    applyOps: async (steps, dryRun, batch) => {
      const runtime = univerRef.current
      const state = lazyWorkbookRef.current
      const workbook = runtime?.univerAPI.getActiveWorkbook()
      if (!runtime || !state || !workbook) {
        return { ok: false, reason: t('appNoWorkbookOpen') }
      }
      if (dryRun) {
        try {
          const plan = planFromOps(steps[0]!(), workbook, 'mcp')
          return {
            ok: true,
            dryRun: true,
            structuralChanges: plan.structuralChanges.map((change) => change.label),
            formatChanges: plan.formatChanges.map((change) => change.label),
            cellChanges: plan.cellChanges
              .slice(0, 100)
              .map((change) => ({ address: change.address, after: change.after.value })),
            cellChangeCount: plan.cellChanges.length,
            sheetRenames: plan.sheetRenames.map((rename) => `${rename.before} -> ${rename.after}`),
          }
        } catch (error: unknown) {
          return { ok: false, reason: error instanceof Error ? error.message : String(error) }
        }
      }
      const ops: WorkbookOperation[] = []
      const outcome = await runUiOpSteps(
        steps.map((step) => () => {
          const next = step()
          ops.push(...next)
          return next
        }),
        undefined,
        batch,
      )
      if (!outcome.ok) return outcome
      // A formula's text lands synchronously but its result is computed
      // asynchronously, so an immediate read of the cells this batch targeted
      // would show null and an agent could read that as a failed edit. Report
      // the computed values with the result (see formula-values.ts).
      const targets = formulaTargetsFromOps(ops)
      if (targets.length === 0) return outcome
      const values = await awaitFormulaValues(targets, (addresses, sheetId) =>
        readCellsImpl(readContext(), [...addresses], sheetId),
      )
      // Remember which cells settled so the next save can write a real cached
      // <v> for them (the overlay skips the very cells a batch just wrote); the
      // value itself is read live at save time, see formula-values.ts.
      for (const cell of values) {
        rememberFormulaValue(cell.sheetId, cell.address, { formula: cell.formula ?? '' })
      }
      return { ...outcome, formulaValues: values }
    },
    saveTo: async (path, overwrite) => handleSave('save-as', true, { path, overwrite }),
  }
  useEffect(() => {
    const handlers = mcpSheetHandlersRef
    return installSheetsMcpBridge({
      hasWorkbook: () => handlers.current?.hasWorkbook() ?? false,
      context: () => handlers.current?.context(),
      readCells: (addresses, sheetId) => handlers.current?.readCells(addresses, sheetId) ?? {},
      sheets: () => handlers.current?.sheets() ?? [],
      focusSheet: (sheetId, address) => handlers.current?.focusSheet(sheetId, address),
      applyOps: async (steps, dryRun, batch) =>
        (await handlers.current?.applyOps(steps, dryRun, batch)) ?? {
          ok: false,
          reason: 'not ready',
        },
      saveTo: async (path, overwrite) =>
        (await handlers.current?.saveTo(path, overwrite)) ?? {
          ok: false,
          error: 'the spreadsheet is not ready',
        },
    })
  }, [])
  /// Re-renders the floating visuals after a journal mutation (edits and
  /// their undo/redo closures share it).
  function refreshLazyVisuals(state: LazyWorkbookState): void {
    const runtime = univerRef.current
    if (!runtime || lazyWorkbookRef.current !== state) return
    setPendingEdits(journalSize(state.editJournal))
    setVisualEditTick((tick) => tick + 1)
    queueVisualInstall(
      runtime,
      lazyWorkbookRef,
      visualDisposablesRef,
      visualInstallTimerRef,
      chartEditRef,
      chartVectorRef,
      shapeEditRef,
    )
  }

  function refreshDemoVisuals(): void {
    if (lazyWorkbookRef.current) return
    setVisualEditTick((tick) => tick + 1)
    queueDemoVisualInstallForActiveSheet()
  }

  const chartSyncRef = useRef<{
    timer: ReturnType<typeof setTimeout> | null
    dirty: Map<string, CellBounds>
    pending: Map<string, CellBounds>
  }>({ timer: null, dirty: new Map(), pending: new Map() })

  function queueChartDataSync(sheetId: string, bounds: CellBounds): void {
    queueChartDataSyncImpl(visualSyncContext(), sheetId, bounds)
  }

  chartEditRef.current = (editKey, edit) => applyChartEditImpl(visualSyncContext(), editKey, edit)
  chartVectorRef.current = (editKey, rangeText) =>
    readChartVectorImpl(visualSyncContext(), editKey, rangeText)
  shapeEditRef.current = (visualId, changes) =>
    applyShapeEditImpl(visualSyncContext(), visualId, changes)

  // Ribbon echo of the selected chart; a live lookup so deletion, file
  // switches, and pending type edits reflect without extra bookkeeping.
  const selectedChart = (() => {
    if (!selectedVisual || selectedVisual.kind !== 'chart') return null
    const state = lazyWorkbookRef.current
    const live: WorkbookVisualObject | undefined = state
      ? [...state.file.visuals, ...state.editJournal.visualAdds].find(
          (candidate) => candidate.id === selectedVisual.id,
        )
      : (adapterRef.current.findVisual(selectedVisual.id) ?? undefined)
    if (!live?.chart || (state && state.editJournal.visualEdits.get(live.id)?.remove)) return null
    const pending =
      state && live.chartPath ? state.editJournal.chartEdits.get(live.chartPath) : undefined
    const currentChart = pending ? applyChartStateEdit(live.chart, pending) : live.chart
    const convertible = convertibleType(live.chart)
    const currentType = pending?.chartType ?? convertible
    const isPie =
      currentType !== null
        ? currentType === 'pie' || currentType === 'doughnut'
        : live.chart.chartTypes.some((type) => type.includes('pie') || type.includes('doughnut'))
    return {
      title: pending?.title ?? live.chart.title,
      convertible,
      currentType,
      canEdit: !state || live.chartPath !== undefined || live.id.startsWith('added-'),
      isPie,
      hasAxes: currentType !== null && !isPie,
      // A pending conversion always lands on a labelable family.
      canLabel: pending?.chartType !== undefined || chartSupportsDataLabels(live.chart.chartTypes),
      seriesCount: currentChart.series.length,
      categoryCount: currentChart.series[0]?.categories.length ?? 0,
      series: currentChart.series,
      legend: pending?.legend ?? live.chart.legend,
      axisTitles: { ...live.chart.axisTitles, ...pending?.axisTitles },
      dataLabels: pending?.dataLabels ?? live.chart.dataLabels,
      grouping: pending?.grouping ?? live.chart.grouping,
    }
  })()

  // Ribbon echo of the selected picture (live lookup, same recipe as the
  // chart echo): deletion, file switches, and pending edits reflect without
  // extra bookkeeping.
  const selectedImage = (() => {
    if (!selectedVisual || selectedVisual.kind !== 'image') return null
    const state = lazyWorkbookRef.current
    const live: WorkbookVisualObject | undefined = state
      ? [...state.file.visuals, ...state.editJournal.visualAdds].find(
          (candidate) => candidate.id === selectedVisual.id,
        )
      : (adapterRef.current.findVisual(selectedVisual.id) ?? undefined)
    if (!live || (state && state.editJournal.visualEdits.get(live.id)?.remove)) return null
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    const size = worksheet ? visualFrameSizePx(worksheet, live.anchor) : { width: 0, height: 0 }
    return {
      id: live.id,
      editable: !state || isEditableImage(live) || isEditableFileVisual(live),
      widthPx: size.width,
      heightPx: size.height,
      srcRect: live.srcRect ?? null,
      lum: live.lum ?? null,
      rotation: live.rotation ?? 0,
      flipH: live.flipH === true,
      flipV: live.flipV === true,
      lineColor: live.lineColor ?? null,
      lineWidth: live.lineWidth ?? null,
      opacity: live.opacity ?? 1,
      editAs: live.editAs ?? 'twoCell',
    }
  })()

  /// Locates the live visual object for a picture op (echo + journal lookups).
  const liveSelectedVisual = (): WorkbookVisualObject | null => {
    if (!selectedVisual) return null
    const state = lazyWorkbookRef.current
    return (
      (state
        ? [...state.file.visuals, ...state.editJournal.visualAdds].find(
            (candidate) => candidate.id === selectedVisual.id,
          )
        : (adapterRef.current.findVisual(selectedVisual.id) ?? undefined)) ?? null
    )
  }

  const handlePictureEdit = (picture: NonNullable<ShapeEditChanges['picture']>): void => {
    const id = selectedVisual?.id
    if (!id) return
    applyShapeEditImpl(visualSyncContext(), id, { picture })
  }

  const renderEchartPoster = async (optionJson: string, title?: string): Promise<string> => {
    const { parseOptionSmart } = await import('@chaoffice/chart-kit/revive')
    const { renderOptionSnapshot } = await import('@chaoffice/chart-kit/snapshot')
    const option = await parseOptionSmart(optionJson)
    const url = await renderOptionSnapshot(option, { width: 640, height: 400 })
    void title
    return url
  }

  const handlePictureMediaReplace = (mediaReplace: {
    mediaType: 'image/png' | 'image/jpeg' | 'image/gif'
    base64: string
  }): void => {
    const id = selectedVisual?.id
    if (!id) return
    applyShapeEditImpl(visualSyncContext(), id, { mediaReplace })
  }

  const handlePictureRotate = (quarter: 1 | -1): void => {
    const id = selectedVisual?.id
    const live = liveSelectedVisual()
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    if (!id || !live || !worksheet) return
    const current = (((live.rotation ?? 0) % 360) + 360) % 360
    const target = (Math.round(current / 90) * 90 + quarter * 90 + 360) % 360
    const rotated = anchorRotatedTo(worksheet, live.anchor, current, target)
    applyShapeEditImpl(visualSyncContext(), id, {
      anchor: rotated.anchor,
      frameSize: { width: rotated.frameWidth, height: rotated.frameHeight },
      picture: { rotation: target === 0 ? null : target },
    })
  }

  const handlePictureReset = (): void => {
    const id = selectedVisual?.id
    const live = liveSelectedVisual()
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    if (!id || !live || !worksheet) return
    const current = (((live.rotation ?? 0) % 360) + 360) % 360
    const rotated = current === 0 ? null : anchorRotatedTo(worksheet, live.anchor, current, 0)
    applyShapeEditImpl(visualSyncContext(), id, {
      ...(rotated
        ? {
            anchor: rotated.anchor,
            frameSize: { width: rotated.frameWidth, height: rotated.frameHeight },
          }
        : {}),
      picture: {
        srcRect: null,
        lum: null,
        rotation: null,
        flipH: null,
        flipV: null,
        lineColor: null,
        lineWidth: null,
        opacity: null,
      },
    })
  }

  /// Full-resolution bytes of the selected picture (crop dialog preview /
  /// media reuse). Session images carry inline data URLs; file visuals fetch
  /// through the sidecar media reader.
  const handlePictureGetSource = async (): Promise<{
    mediaType: string
    base64: string
  } | null> => {
    const live = liveSelectedVisual()
    if (!live || live.kind !== 'image') return null
    if (live.mediaDataUrl) {
      const [head = '', base64] = live.mediaDataUrl.split(',')
      const mime = /data:([^;]+)/.exec(head)?.[1]
      if (!mime || !base64) return null
      return { mediaType: mime, base64 }
    }
    const sessionId = workbookFile?.sessionId
    if (!sessionId) return null
    return window.desktopApi.readWorkbookMedia({ sessionId, visualId: live.id })
  }

  const handlePictureAnchoring = (editAs: 'twoCell' | 'oneCell' | 'absolute'): void => {
    const id = selectedVisual?.id
    if (!id) return
    // 'twoCell' is the OOXML default — the gateway strips the attribute
    // rather than writing it; session objects just store the value.
    applyShapeEditImpl(visualSyncContext(), id, { editAs })
  }

  const handlePictureResize = (widthPx: number, heightPx: number): void => {
    const id = selectedVisual?.id
    const live = liveSelectedVisual()
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    if (!id || !live || !worksheet) return
    applyShapeEditImpl(visualSyncContext(), id, {
      anchor: anchorResized(worksheet, live.anchor, widthPx, heightPx),
    })
  }

  // Shape Format echo: the selected shape's paint with pending edits applied.
  const selectedShape = ((): SelectedShapeRibbon | null => {
    if (!selectedVisual || selectedVisual.kind !== 'shape') return null
    const state = lazyWorkbookRef.current
    if (!state) return null
    const live = [...state.file.visuals, ...state.editJournal.visualAdds].find(
      (candidate) => candidate.id === selectedVisual.id,
    )
    if (!live || !(isEditableShape(live) || isEditableFileVisual(live))) return null
    const edit = state.editJournal.visualEdits.get(live.id)
    if (edit?.remove) return null
    return {
      fillColor: edit?.fillColor ?? live.fillColor,
      lineColor: edit?.lineColor ?? live.lineColor,
    }
  })()

  const activePageLayout = (() => {
    const worksheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    const state = lazyWorkbookRef.current
    const sheetId = worksheet?.getSheetId()
    const journalState = sheetId ? (state?.editJournal.pageSetup.get(sheetId) ?? {}) : {}
    const showGridlines =
      journalState.showGridlines ?? (worksheet ? !worksheet.hasHiddenGridLines() : true)
    const showHeadings =
      journalState.showHeadings ??
      (worksheet ? worksheet.getSheet().getConfig().rowHeader.hidden !== BooleanNumber.TRUE : true)
    const pageBreakPreview = sheetId ? pageBreakPreviewSheets.has(sheetId) : false
    if (!worksheet || !state || !sheetId) {
      return {
        ...journalState,
        showGridlines,
        showHeadings,
        pageBreakPreview,
        rightToLeft: journalState.rightToLeft ?? false,
      }
    }
    // Ribbon echoes resolve through the same pipeline as the PDF export, so a
    // file-saved print area / gridlines / headings check on instead of
    // reading as off until the user re-sets it.
    const fileSheet = state.file.sheets.find((sheet) => sheet.id === sheetId)
    const ops = state.editJournal.structuralOps.get(sheetId) ?? []
    const setup = resolveEffectivePageSetup(
      journalState,
      state.sheetFilePageSetups.get(sheetId) ?? null,
      {
        ...(fileSheet?.printArea === undefined ? {} : { printArea: fileSheet.printArea }),
        ...(fileSheet?.printTitles === undefined ? {} : { printTitles: fileSheet.printTitles }),
      },
      ops,
    )
    return {
      ...journalState,
      orientation: setup.orientation,
      paperSize: setup.paperSize,
      scale: setup.scale,
      fitToWidth: setup.fitToWidth,
      fitToHeight: setup.fitToHeight,
      fitToPage: setup.fitToPage,
      printGridlines: setup.printGridlines,
      printHeadings: setup.printHeadings,
      printArea: setup.printAreas.length > 0 ? setup.printAreas.join(',') : undefined,
      printTitles: setup.printTitles ?? undefined,
      showGridlines,
      showHeadings,
      rightToLeft: journalState.rightToLeft ?? (worksheet ? sheetIsRightToLeft(worksheet) : false),
      pageBreakPreview,
    }
  })()

  // Formula view is per sheet and persisted (sheetView/@showFormulas), so a
  // sheet can open showing formulas instead of values. The status bar says so;
  // without it the sheet reads as a broken one. activeSheetId is state so a
  // sheet switch re-renders this even when nothing else changed.
  const activeShowFormulas = (() => {
    const state = lazyWorkbookRef.current
    const sheetId =
      activeSheetId ??
      univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    if (!sheetId || !state) return false
    return formulaViewSheets(state).has(sheetId)
  })()

  // Chart panels resolve their chart live (pending edits applied), so every
  // control reflects the state the next save would write.
  const visualDialogTarget = (() => {
    if (!visualDialog) return null
    const state = lazyWorkbookRef.current
    return state
      ? liveVisual(state, visualDialog.visualId)
      : ((adapterRef.current.findVisual(visualDialog.visualId) as WorkbookVisualObject | null) ??
          null)
  })()
  const chartDialogTarget = (() => {
    if (!chartDialog) return null
    const state = lazyWorkbookRef.current
    const live: WorkbookVisualObject | undefined = state
      ? [...state.file.visuals, ...state.editJournal.visualAdds].find(
          (candidate) =>
            candidate.chartPath === chartDialog.editKey || candidate.id === chartDialog.editKey,
        )
      : (adapterRef.current.findVisual(chartDialog.editKey) ?? undefined)
    // A visual pending removal must not keep a live panel producing edits.
    if (!live?.chart || (state && state.editJournal.visualEdits.get(live.id)?.remove)) return null
    const pending =
      state && live.chartPath ? state.editJournal.chartEdits.get(live.chartPath) : undefined
    return {
      visualId: live.id,
      chart: applyChartStateEdit(live.chart, pending),
      supported: chartSupportsSeriesReplace(live.chart.chartTypes),
    }
  })()

  // chaoffice CLI (`open --range`, `selection`): the shell evaluates this hook
  useEffect(() => {
    ;(window as unknown as Record<string, unknown>).__chaofficeControl = (req: ControlRequest) =>
      handleSheetsControl(
        req,
        univerRef.current?.univerAPI.getActiveWorkbook(),
        lazyWorkbookRef.current !== null,
        {
          ribbon: handleRibbonCommand,
          edge: async (edge) => {
            await univerRef.current?.univerAPI.executeCommand(
              edge === 'start' ? SELECT_SHEET_HOME_ID : SELECT_SHEET_END_ID,
            )
          },
          zoomPercent: () => {
            const sheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
            return sheet ? percentFromRatio(sheet.getZoom()) : zoomPercent
          },
        },
      )
  })

  const aiScopeChip = resolveScopeChip(aiRunScope, aiScope, aiScopeDismissed)

  return (
    <>
      <ToastHost />
      {rangePick && (
        <RangePickBar
          label={rangePick.label}
          value={rangePick.value}
          onChange={(value) =>
            setRangePick((session) => (session === null ? session : { ...session, value }))
          }
          onConfirm={() => finishRangePick(rangePick.value)}
          onCancel={() => finishRangePick(null)}
        />
      )}
      {recoveryPrompt && (
        <RecoveryDialog
          prompt={recoveryPrompt}
          onChoose={(restore) => {
            setRecoveryPrompt(null)
            window.desktopApi?.replyRecoveryPrompt?.(restore)
          }}
        />
      )}
      {fullLoadPrompt && (
        <div className="dialog-backdrop">
          <div
            className="format-cells-dialog recovery-dialog"
            role="dialog"
            aria-label={t('appFullLoadFilterTitle')}
          >
            <section className="dialog-body">
              <div className="recovery-heading">
                <h2>{t('appFullLoadFilterTitle')}</h2>
              </div>
              <p className="recovery-body">
                {t(fullLoadPrompt === 'ask' ? 'appFullLoadFilterBody' : 'appFullLoadTooLarge')}
              </p>
            </section>
            <div className="dialog-actions">
              <button className="secondary" onClick={() => setFullLoadPrompt(null)}>
                {t('appDialogCancel')}
              </button>
              {fullLoadPrompt === 'ask' && (
                <button
                  className="primary-action"
                  autoFocus
                  onClick={() => {
                    setFullLoadPrompt(null)
                    const runtime = univerRef.current
                    if (!runtime) return
                    setMessage(t('appFullLoadRunning'))
                    // Joins a load that is already running (e.g. from Print).
                    void startFullLoad(runtime, lazyWorkbookRef, setMessage)
                  }}
                >
                  {t('appFullLoadStart')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {visualDialog && visualDialogTarget && (
        <VisualDialog
          kind={visualDialog.kind}
          visual={visualDialogTarget}
          frame={
            lazyWorkbookRef.current
              ? visualFrameInfo(lazyWorkbookRef.current, visualDialogTarget.id)
              : null
          }
          onApply={(changes) => {
            const state = lazyWorkbookRef.current
            const runtime = univerRef.current
            if (visualDialog.kind === 'size') {
              const { size, editAs } = changes as SizeDialogResult
              const edit =
                size && state && runtime
                  ? frameChangeEdit(state, runtime, visualDialogTarget, size)
                  : null
              if (!edit && !editAs) return
              shapeEditRef.current(visualDialogTarget.id, {
                ...edit,
                ...(editAs ? { editAs } : {}),
              })
              return
            }
            shapeEditRef.current(visualDialogTarget.id, changes as ShapeEditChanges)
          }}
          onClose={() => setVisualDialog(null)}
        />
      )}
      {viewImage && (
        <ImageViewer
          src={viewImage}
          lang={getLang()}
          labels={{
            zoomIn: t('appZoomIn'),
            zoomOut: t('appZoomOut'),
            actualSize: t('appImgActualSize'),
            fitToWindow: t('appImgFitWindow'),
            save: t('appImgSaveAs'),
            close: t('appImgClose'),
          }}
          onClose={() => setViewImage(null)}
        />
      )}
      {chartDialog && chartDialogTarget && chartDialog.kind === 'format' && (
        <ChartFormatPane
          chart={chartDialogTarget.chart}
          element={
            chartElement?.visualId === chartDialogTarget.visualId ? chartElement.element : null
          }
          onEdit={(edit) => chartEditRef.current(chartDialog.editKey, edit)}
          onClose={() => setChartDialog(null)}
        />
      )}
      {chartDialog && chartDialogTarget && chartDialog.kind === 'select-data' && (
        <SelectDataDialog
          chart={chartDialogTarget.chart}
          supported={chartDialogTarget.supported}
          readVector={(range) => chartVectorRef.current(chartDialog.editKey, range)}
          onApply={(edit) => chartEditRef.current(chartDialog.editKey, edit)}
          onClose={() => setChartDialog(null)}
        />
      )}
            {/* LOCAL(2026-09-21, d8201ad0): 每会话一个隐藏宿主实例(D9):持有转录/loop/附件,视图经 onState 上报 */}
      {conv.open.map((c) => (
        <AiSheetsConversation
          key={c.chatId}
          chatId={c.chatId}
          projectId={conv.projectId}
          onUsage={(usage) => setSessionUsage((prev) => addTokenUsage(prev, usage))}
          getSettings={() => aiSettingsRef.current ?? ({} as AiSettingsV2)}
          getSkillDeps={sheetsSkillDeps}
          mergePaths={(paths) => {
            const runtime = univerRef.current
            if (!runtime) throw new Error(t('appMergeWorkbooksFailed'))
            return mergeAttachedWorkbooks({ runtime, lazyWorkbookRef, setMessage }, paths)
          }}

          runDeterministicPlan={runDeterministicPlan}
          kb={kbAugment}
          setMessage={setMessage}
          beginRun={() => {
            setAiRunScope(aiScopeDismissed ? null : aiScope)
            aiApplyPromisesRef.current = []
            return aiScope && !aiScopeDismissed
              ? { label: scopeLabel(aiScope.a1, aiScope.columns ?? null, t) }
              : undefined
          }}
          getLiveScope={() =>
            aiScope && !aiScopeDismissed
              ? { label: scopeLabel(aiScope.a1, aiScope.columns ?? null, t) }
              : undefined
          }
          endRun={() => setAiRunScope(undefined)}
          onRunStart={(patch) => {
            activeRunPatchRef.current = patch
          }}
          onRunEnd={() => {
            activeRunPatchRef.current = null
          }}
          autoSave={() => autoSaveCompletedAiRun()}
          onRunningChange={(running) => conv.setRunning(c.chatId, running)}
          onFirstMessage={(text) => conv.reportTitle(c.chatId, text)}
          onTurnEnd={() => conv.touch(c.chatId)}
          onRegister={registerConvHandle(c.chatId)}
          onUnregister={unregisterConvHandle(c.chatId)}
          onState={(view) =>
            setConvViews((prev) => ({ ...prev, [c.chatId]: view }))
          }
        />
      ))}
<ExcelShell
        aiSettings={aiSettings}
        onAiSettingsRefresh={async () => {
          setAiSettingsState(await window.desktopApi.getAiSettings())
        }}
        prompt={prompt}
        preview={preview}
        sheetHasContent={sheetHasContent}
        pageLayout={activePageLayout}
        printHost={printHost}
        onClosePrint={() => setPrintHost(null)}
        calcManual={calcManual}
        queryConnections={queryConnections}
        showFormulas={activeShowFormulas}
        onGoalSeek={(setCell, toValue, byCell) => {
          const runtime = univerRef.current
          if (!runtime) return Promise.reject(new Error(t('appWorkbookNotReady')))
          return solveGoalSeek(runtime, { setCell, toValue, byCell })
        }}
        onDataTable={(input) => {
          const runtime = univerRef.current
          if (!runtime) return Promise.reject(new Error(t('appWorkbookNotReady')))
          return applyDataTable(runtime, input)
        }}
        onGetDataTableRange={() => {
          // Excel's flow starts from the selected table region; a single-cell
          // selection cannot be a data table, so the field starts empty.
          const range = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveRange()
          return range && range.getHeight() > 1 && range.getWidth() > 1 ? range.getA1Notation() : ''
        }}
        onFillSeries={(options) => {
          const runtime = univerRef.current
          return runtime ? applyFillSeries(runtime, options, t) : t('appWorkbookNotReady')
        }}
        onGetFillSeriesContext={() =>
          fillSeriesContext(univerRef.current, lazyWorkbookRef.current?.file.date1904 === true)
        }
        selectionFormat={selectionFormat}
        // adapted(2026-12-03): statusMessage 升级为 theirs 的 progressivePreview 三态；
        // theirs 的 formatPainterActive/onOpenWorkbook 本地 ExcelShell 无消费面未收
        // （空 csv 提示两件已在下方自动合并区，去重）
        cellMode={cellMode}
        statusMessage={
          openingWorkbook
            ? t('appOpeningWorkbook')
            : progressivePreview
              ? t(progressivePreview)
              : message
        }
        onStatus={setMessage}
        onGetVisualObjects={() => {
          const runtimeNow = univerRef.current
          const ws = runtimeNow?.univerAPI.getActiveWorkbook()?.getActiveSheet()
          return ws ? listSheetVisuals(ribbonContext(), ws) : []
        }}
        onLocateVisual={(item) => {
          const runtimeNow = univerRef.current
          if (!runtimeNow) return
          void runtimeNow.univerAPI.executeCommand('sheet.command.scroll-to-cell', {
            range: {
              startRow: item.fromRow,
              endRow: item.fromRow,
              startColumn: item.fromColumn,
              endColumn: item.fromColumn,
            },
          })
        }}
        aiBusy={aiBusy}
        {...(sessionUsage !== undefined ? { sessionUsage } : {})}
        emptyCsvNotice={emptyCsvNotice}
        onDismissEmptyCsvNotice={() => setEmptyCsvNotice(false)}
        chat={chat}
        historicChat={historicChat}
        attachments={attachments}
        attachedSkills={attachedSkills}
        onToggleSkill={toggleSkill}
        attachNotice={attachNotice}
        onPickAttachments={() => void handlePickAttachments()}
        onAddAttachmentPaths={(paths) => void handleAddAttachmentPaths(paths)}
        onAddPastedImage={(data, ext) => void handleAddPastedImage(data, ext)}
        onRemoveAttachment={handleRemoveAttachment}
        onAttach={handleAttach}
        onPromptChange={setPrompt}
        onSend={handleSend}
        onStop={handleStopAgent}
        conversations={{
          // LOCAL(2026-09-21, d8201ad0): tab 行 = [会话…][助手](D1)。
          // LOCAL(2026-09-22, d8201ad0): D13——历史不是 tab,走 AiChatPanel 的 [🕘]
          // 图标下拉浮层;D12——空会话(从未发言)关闭时由 hook 直接丢弃、不进历史
          tabs: [
            ...conv.open.map((c) => ({
              id: c.chatId,
              label: c.title || t('aiConvUntitled'),
              running: conv.runningIds.has(c.chatId),
              onClose: () => closeFlow(c.chatId),
            })),
            { id: 'assistant', label: t('aiTabAssistant') },
          ],
          activeId: conv.activeTab,
          onTabChange: conv.setActiveTab,
          onCreate: () => conv.create(),
          confirmBubble:
            closeConfirmId !== null
              ? {
                  body: t('aiConvCloseRunningBody'),
                  confirmLabel: t('aiConvStopClose'),
                  cancelLabel: t('aiConvCancel'),
                  onConfirm: () => {
                    const id = closeConfirmId
                    setCloseConfirmId(null)
                    if (id !== null) void closeConversation(id)
                  },
                  onCancel: () => setCloseConfirmId(null),
                }
              : null,
          history: {
            items: conv.closed,
            onRestore: (chatId) => conv.restore(chatId),
            // 单删/全删只作用于历史(未打开)会话;确认在浮层内完成(D3/D13)
            onDelete: (chatId) => conv.removeClosed(chatId),
            onDeleteAll: () => conv.removeAllClosed(),
          },
          showEmpty: conv.ready && conv.activeTab === 'empty',
          onEmptyCreate: () => conv.create(),
        }}
        onUndo={handleUndo}
        aiScopeRange={aiScopeChip.range}
        aiScopeColumns={aiScopeChip.columns ?? null}
        aiScopeLocked={aiScopeChip.locked}
        aiSelectionAskAnchor={aiSelectionAskAnchor}
        onAiSelectionAskDismiss={() => setAiSelectionAskAnchor(null)}
        onAiScopeDismiss={() => {
          setAiScopeDismissed(true)
          setAiSelectionAskAnchor(null)
        }}
        onAiCitation={handleAiCitation}
        canUndo={univerHist.canUndo || (!lazyWorkbookRef.current && adapterRef.current.canUndo)}
        canRedo={univerHist.canRedo}
        onCommand={handleRibbonCommandFromRibbon}
        onIsCellEditing={isCellEditing}
        zoomPercent={zoomPercent}
        // Blank-draft sessions (new workbook, converted import) keep the Save
        // and Save-As entries alive: Save routes to the naming dialog via
        // save-actions (needsSaveAs branch), Save-As is always meaningful.
        canSave={pendingEdits > 0 || Boolean(lazyWorkbookRef.current?.file.needsSaveAs)}
        onSave={() => void handleSave('save')}
        canSaveAs={
          workbookFile !== null || Boolean(lazyWorkbookRef.current?.file.needsSaveAs)
        }
        onSaveAs={() => void handleSave('save-as')}
        onOpen={() => void handleInspectWorkbook()}
        onExportPdf={() => void handleExportPdfImpl(pageLayoutContext())}
        onExportCsv={() => void handleExportCsvImpl(csvExportContext())}
        onNameWithAi={() => void nameWithAi()}
        onRedo={handleRedo}
        autoSave={autoSave}
        onAutoSaveChange={setAutoSave}
        selectedChart={selectedChart}
        selectedImage={selectedImage}
        onPictureEdit={handlePictureEdit}
        onPictureMediaReplace={handlePictureMediaReplace}
        onPictureRotate={handlePictureRotate}
        onPictureReset={handlePictureReset}
        onInsertPictureData={(dataUrl) => insertPictureFromDataImpl(visualContext(), dataUrl)}
        onPictureAnchoring={handlePictureAnchoring}
        onPictureResize={handlePictureResize}
        onPictureGetSource={handlePictureGetSource}
        onPictureDelete={() => {
          const id = selectedVisual?.id
          if (!id) return
          applyShapeEditImpl(visualSyncContext(), id, { remove: true })
        }}
        onGetSortColumns={sortColumnOptions}
        onGetSheetProtection={sheetProtectionEcho}
        onGetSheetNames={() => {
          const wb = univerRef.current?.univerAPI.getActiveWorkbook()
          return wb ? wb.getSheets().map((sheet) => sheet.getSheetName()) : []
        }}
        onGetActiveSheetIndex={() => {
          const wb = univerRef.current?.univerAPI.getActiveWorkbook()
          if (!wb) return 0
          const activeId = wb.getActiveSheet().getSheetId()
          return wb.getSheets().findIndex((sheet) => sheet.getSheetId() === activeId)
        }}
        selectedShape={selectedShape}
        selectedVisualKind={
          selectedVisual?.kind === 'image' || selectedVisual?.kind === 'shape'
            ? selectedVisual.kind
            : null
        }
        selectedTable={selectedTable}
        outlineSummary={outlineSummarySettings(
          lazyWorkbookRef.current,
          univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId(),
        )}
        tableCreatedSeq={tableCreatedSeq}
        onGetCreateTableRange={() => createTableDefaultRange(tableDesignContext())}
        onProtectSheet={protectActiveSheet}
        onUnprotectSheet={unprotectActiveSheet}
        sheetTabActions={sheetTabActions}
        onGetWorkbookProtection={workbookProtectionEcho}
        passwordProtected={workbookFile?.passwordProtected === true}
        spellcheckOn={spellcheckOn}
        formulaBarVisible={formulaBarVisible}
        crossHighlightVisible={crossHighlightVisible}
        splitActive={splitActive}
        pageLayoutView={pageLayoutView}
        showRuler={showRuler}
        pageLayoutResult={pageLayoutResult}
        pageLayoutActiveCell={pageLayoutActiveCell}
        onGetGridCanvas={gridCanvas}
        onPageLayoutSelectCell={(row, column) => selectPageLayoutCell(row, column, false)}
        onPageLayoutOpenCell={(row, column) => selectPageLayoutCell(row, column, true)}
        onGetProtectedRanges={protectedRangesSnapshot}
        onApplyProtectedRanges={applyProtectedRanges}
        onGetDefinedNames={definedNameRows}
        onDefinedNameAction={handleDefinedNameAction}
        onGetPivotFields={(sourceRange) => pivotFieldOptionsImpl(pivotContext(), sourceRange)}
        onGetSourceRange={() => getSourceRangeImpl(pivotContext())}
        onCreatePivot={(request) => handleCreatePivotImpl(pivotContext(), request)}
        onGetPivotEditSeed={() => pivotEditInitialImpl(pivotContext())}
        onEditPivot={(config) => handleEditPivotApplyImpl(pivotContext(), config)}
        onGetPivotFieldMembers={(fieldIndex) => pivotFieldMembersImpl(pivotContext(), fieldIndex)}
        pivotSelectionKey={pivotSelectionKey}
        onRefreshPivot={() => handleRefreshPivotImpl(pivotContext())}
        onIsSelectionInPivot={() => isSelectionInPivotImpl(pivotContext())}
        onGetActiveCell={() => activeCellLabelImpl(dataToolsContext())}
        onGetAnchorValue={anchorCellValue}
        activeCellA1={activeCellA1}
        onGoToReference={(ref) => goToReferenceImpl(dataToolsContext(), ref)}
        onListDefinedNames={() => listDefinedNamesImpl(dataToolsContext())}
        onApplyFormula={(formula, target) =>
          handleApplyFormulaImpl(dataToolsContext(), formula, target)
        }
        onReadWorkbookQueries={() =>
          workbookFile
            ? window.desktopApi.readWorkbookQueries({ sessionId: workbookFile.sessionId })
            : Promise.resolve([])
        }
        onReadPasteSpecialSource={readPasteSpecialSourceFromRuntime}
        onPasteSpecial={handlePasteSpecial}
        functionArguments={functionArgumentsHost}
        onListFunctions={() => {
          const runtime = univerRef.current
          return runtime ? readLiveFunctionInfos(runtime) : []
        }}
        onPickRange={pickRange}
        onPreviewFormula={(formula) => previewFormulaValue(univerRef.current, formula)}
        onCreateSubtotal={(config) => handleCreateSubtotalImpl(dataToolsContext(), config)}
        onCreateConsolidate={(config) => handleCreateConsolidateImpl(dataToolsContext(), config)}
        onGetConsolidateDefault={() => consolidateDefaultReferenceImpl(dataToolsContext())}
        onApplyHeaderFooter={(result) => handleApplyHeaderFooterImpl(pageLayoutContext(), result)}
      />
      {openingWorkbook && (
        <div className="workbook-opening-screen" role="status" aria-live="polite">
          <ImportProgressCard
            progress={importProgress}
            label={t('appOpeningWorkbook')}
            cancelLabel={t('appDialogCancel')}
            onCancel={() => {
              // the open ends with nothing opened, but it is the user's own
              // doing: it is not a failed open and not a cancelled selection
              importCancelledRef.current = true
              void window.desktopApi?.cancelImport?.()
            }}
          />
        </div>
      )}
      {encryptedPasswordPrompt && (
        <EncryptedWorkbookPasswordDialog
          error={encryptedPasswordPrompt.error}
          onSubmit={(password) => answerEncryptedWorkbookPassword(password)}
          onClose={() => answerEncryptedWorkbookPassword(null)}
        />
      )}
      {changeWorkbookPasswordOpen && (
        <ChangeWorkbookPasswordDialog
          onSubmit={updateWorkbookPassword}
          onClose={() => setChangeWorkbookPasswordOpen(false)}
        />
      )}
      <ThreadedCommentsPane getRuntime={getRuntime} />
      <NotePicturesPane
        file={workbookFile}
        pending={pendingNotePictures()}
        onRemove={(sheetId, row, column) =>
          handleRemoveNotePicture(ribbonContext(), sheetId, row, column)
        }
        getRuntime={getRuntime}
      />
      <ThreadHoverCard hover={threadHover} />
      <NotePictureHoverCard
        card={notePopupCard}
        sessionId={workbookFile?.sessionId}
        onRemove={(sheetId, row, column) => {
          handleRemoveNotePicture(ribbonContext(), sheetId, row, column)
          setNotePopupCard(null)
        }}
      />
      {redactDialog && (
        <RedactDialog
          seed={redactDialog.seed}
          rangeLabel={redactDialog.rangeLabel}
          onSubmit={onRedactConfirm}
          onCancel={() => setRedactDialog(null)}
        />
      )}
      {findReplaceService && (
        <FindReplacePanel
          service={findReplaceService}
          getWorkbook={() =>
            univerRef.current?.univer
              .__getInjector()
              .get(IUniverInstanceService)
              .getCurrentUnitOfType<Workbook>(UniverInstanceType.UNIVER_SHEET) ?? null
          }
          onJumpTo={(sheetId, bounds) =>
            void selectWorkbookRange(readContext(), sheetId, bounds, setMessage)
          }
          onClose={() =>
            univerRef.current?.univer.__getInjector().get(FindReplaceController).closePanel()
          }
          registerContainer={(element) => {
            const disposable = univerRef.current?.univer
              .__getInjector()
              .get(ILayoutService)
              .registerContainerElement(element)
            return () => disposable?.dispose()
          }}
        />
      )}
      {spellDialogOpen && (
        <SpellingDialog
          onClose={() => setSpellDialogOpen(false)}
          getWorkbook={() => univerRef.current?.univerAPI.getActiveWorkbook() ?? null}
          isWithheld={(sheetId, row, column) =>
            (redactionIndexRef.current ?? NO_REDACTIONS).labelAt(sheetId, row, column) !== null
          }
          onJumpTo={(sheetId, row, column) => {
            void selectWorkbookRange(
              readContext(),
              sheetId,
              { startRow: row, endRow: row, startColumn: column, endColumn: column },
              setMessage,
            )
          }}
          lazyNote={
            lazyWorkbookRef.current && !lazyWorkbookRef.current.flags.preloadComplete
              ? t('appLoadedRegionOnly')
              : ''
          }
          sessionIgnoredRef={spellSessionIgnoredRef}
          setMessage={setMessage}
        />
      )}
      {advancedFilterColumns !== null && (
        <AdvancedFilterDialog
          columns={advancedFilterColumns}
          onApply={(criteria) => handleApplyAdvancedFilterImpl(dataToolsContext(), criteria)}
          onClose={() => setAdvancedFilterColumns(null)}
        />
      )}
      {symbolDialogOpen && (
        <SymbolDialog
          onInsert={(char) => handleInsertSymbolImpl(dataToolsContext(), char)}
          onClose={() => setSymbolDialogOpen(false)}
        />
      )}
      {screenshotDialogOpen && (
        <ScreenshotDialog
          onInsert={(dataUrl, width, height) =>
            handleInsertScreenshot(visualContext(), dataUrl, width, height)
          }
          onClose={() => setScreenshotDialogOpen(false)}
        />
      )}
      {iconsDialogOpen && (
        <IconsDialog
          onInsert={(dataUrl, size, name) =>
            handleInsertIconImpl(visualContext(), dataUrl, size, name)
          }
          onClose={() => setIconsDialogOpen(false)}
        />
      )}
      {equationDialogOpen && (
        <EquationDialog
          onInsert={(dataUrl, width, height) =>
            handleInsertEquationImpl(visualContext(), dataUrl, width, height)
          }
          onClose={() => setEquationDialogOpen(false)}
        />
      )}
      {chartDesignerOpen && (
        <Suspense fallback={null}>
          <ChartDesignerModal
            lang="zh-CN"
            initial={chartDesignerEdit ?? null}
            onClose={() => {
              setChartDesignerEdit(null)
              setChartDesignerOpen(false)
            }}
            onInsert={(payload) => {
              void (async () => {
                const ctx = visualContext()
                // 双击回显的编辑提交:mediaReplace 换海报 + echart 原位重写 sidecar
                if (chartDesignerEdit && payload.snapshotPng) {
                  const m = /^data:[^;]+;base64,([\s\S]*)$/.exec(payload.snapshotPng)
                  if (m && m[1]) {
                    applyShapeEditImpl(visualSyncContext(), chartDesignerEdit.visualId, {
                      mediaReplace: {
                        mediaType: 'image/png',
                        base64: m[1],
                        echart: {
                          optionJson: payload.optionJson,
                          code: payload.code ?? null,
                          groupId: payload.groupId,
                          data: payload.data ?? null,
                        },
                      },
                    })
                  }
                  setChartDesignerEdit(null)
                  setChartDesignerOpen(false)
                  return
                }
                if (payload.engine === 'ooxml' && payload.spec) {
                  const KIND: Record<string, string> = {
                    bar: 'column',
                    line: 'line',
                    pie: 'pie',
                  }
                  const kind = KIND[payload.spec.type]
                  if (kind) await handleInsertChartImpl(ctx, kind)
                } else if (payload.snapshotPng) {
                  // 扩展组:echart visual(快照图 + option/code/数据表随 journal;
                  // sidecar 落盘与双击编辑由 gateway 二期合成)
                  insertEchartVisualImpl(ctx, {
                    dataUrl: payload.snapshotPng,
                    optionJson: payload.optionJson,
                    code: payload.code,
                    groupId: payload.groupId,
                    title: payload.title,
                    ...(payload.data ? { data: payload.data } : {}),
                  })
                }
                setChartDesignerEdit(null)
                setChartDesignerOpen(false)
              })()
            }}
          />
        </Suspense>
      )}
      {recommendedCharts !== null && (
        <RecommendedChartsDialog
          recommendations={recommendedCharts}
          onPick={(kind) => void handleInsertChartImpl(visualContext(), kind)}
          onClose={() => setRecommendedCharts(null)}
        />
      )}
      {slicerPicker !== null && (
        <SlicerFieldPicker
          fields={slicerPicker.fields}
          onPick={(field) => handleCreateSlicerImpl(pivotContext(), field)}
          onClose={() => setSlicerPicker(null)}
        />
      )}
      <SlicerPanels
        slicers={slicers}
        onToggle={(slicerId, member) => handleSlicerToggleImpl(pivotContext(), slicerId, member)}
        onSelectAll={(slicerId) => handleSlicerSelectAllImpl(pivotContext(), slicerId)}
        onRemove={(slicerId) => handleRemoveSlicerImpl(pivotContext(), slicerId)}
      />
      {timelinePicker !== null && (
        <TimelineFieldPicker
          fields={timelinePicker.fields}
          onPick={(field) => handleCreateTimelineImpl(pivotContext(), field)}
          onClose={() => setTimelinePicker(null)}
        />
      )}
      <TimelinePanels
        timelines={timelines}
        onRange={(timelineId, start, end) =>
          handleTimelineRangeImpl(pivotContext(), timelineId, { start, end })
        }
        onClear={(timelineId) => handleTimelineRangeImpl(pivotContext(), timelineId, null)}
        onRemove={(timelineId) => handleRemoveTimelineImpl(pivotContext(), timelineId)}
      />
      {watchOpen && (
        <WatchWindowPanel
          watches={watchCells}
          onResolve={resolveWatch}
          onAddSelection={addWatchSelection}
          onRemove={(key) => setWatchCells(watchCells.filter((cell) => watchKey(cell) !== key))}
          onClose={() => setWatchOpen(false)}
        />
      )}
      {linksOpen && (
        <ExternalLinksPanel
          links={linkStatuses}
          busy={linksBusy}
          notice={linksNotice}
          onUpdate={() => {
            void (async () => {
              const file = lazyWorkbookRef.current?.file
              if (!file || file.needsSaveAs || linksBusy) return
              setLinksBusy(true)
              try {
                await updateExternalLinksFlow({
                  // quiet: a no-op first save is expected here, not a toast.
                  // Real failures still land in the message bar. The update
                  // reads the session, so it must hold every edit.
                  save: () => handleSave('save', true, undefined, undefined, 'reopen'),
                  update: () => {
                    // the first save swaps the workbook session, so the id is
                    // read here rather than captured before the flow ran
                    const current = lazyWorkbookRef.current?.file
                    if (!current) return Promise.reject(new Error('Workbook is not open.'))
                    return window.desktopApi.updateExternalLinks({
                      sessionId: current.sessionId,
                    })
                  },
                  apply: (report) => {
                    const linkRuntime = univerRef.current
                    const linkState = lazyWorkbookRef.current
                    if (linkRuntime && linkState) {
                      applyExternalLinkValues(linkState, linkRuntime, report)
                    }
                  },
                  onStatuses: (report) => {
                    setLinksNotice(null)
                    setLinkStatuses(report.links)
                  },
                })
              } finally {
                setLinksBusy(false)
              }
            })()
          }}
          onBreak={(index) => {
            void (async () => {
              const file = lazyWorkbookRef.current?.file
              const sessionId = file && !file.needsSaveAs ? file.sessionId : null
              if (sessionId === null || linksBusy) return
              setLinksBusy(true)
              try {
                await breakExternalLinkFlow({
                  index,
                  readUsage: () => window.desktopApi.readExternalLinkUsage({ sessionId }),
                  journal: async (cells) => {
                    const runtime = univerRef.current
                    if (!runtime) return async () => {}
                    const restore = (await journalExternalLinkLiterals(runtime, cells)).restore
                    const stateAtJournal = lazyWorkbookRef.current
                    return async () => {
                      // a split save can land phase one (which carried the ops)
                      // and then fail phase two after reopening the workbook:
                      // the file has the break, so putting the formulas back
                      // would now contradict it
                      if (lazyWorkbookRef.current !== stateAtJournal) return
                      await restore()
                    }
                  },
                  queue: (ops) => {
                    pendingExternalLinkOpsRef.current = ops
                  },
                  clear: () => {
                    pendingExternalLinkOpsRef.current = null
                  },
                  save: () => handleSave('save'),
                })
              } finally {
                setLinksBusy(false)
                refreshLinkStatuses()
              }
            })()
          }}
          onChangeSource={(index) => {
            void (async () => {
              const file = lazyWorkbookRef.current?.file
              const sessionId = file && !file.needsSaveAs ? file.sessionId : null
              if (sessionId === null || linksBusy) return
              // a web source has no local file to point at
              if (linkStatuses.find((link) => link.index === index)?.source === null) return
              const picked = await window.desktopApi.selectExternalLinkSource()
              if (!picked) return
              setLinksBusy(true)
              try {
                pendingExternalLinkOpsRef.current = {
                  broken: [],
                  retargets: [{ index, target: externalFileTarget(picked) }],
                }
                await handleSave('save')
              } finally {
                pendingExternalLinkOpsRef.current = null
                setLinksBusy(false)
                refreshLinkStatuses()
              }
            })()
          }}
          onReveal={(index) => {
            const file = lazyWorkbookRef.current?.file
            if (file) window.desktopApi.revealLinkSource({ sessionId: file.sessionId, index })
          }}
          onClose={() => setLinksOpen(false)}
        />
      )}
    </>
  )

  /** the active sheet laid out as printed pages, for View ▸ Page Layout */
  async function buildPageLayout(): Promise<PageLayoutResult> {
    const host = await openPrintPreviewHost(pageLayoutContext())
    if (!host) return { ok: false, message: t('appPageLayoutUnavailable') }
    try {
      const job = await host.buildJob('active', {})
      const document = job.documents[0]
      if (!document) return { ok: false, message: t('appPrintNothing') }
      return {
        ok: true,
        build: {
          html: assemblePrintHtml(job.documents).html,
          pages: document.pages.map((record) => record.page),
          paper: document.paper,
          margins: document.margins,
        },
      }
    } catch (error) {
      if (!(error instanceof PrintError)) console.error('Page Layout failed', error)
      return {
        ok: false,
        message: error instanceof PrintError ? error.message : t('appPageLayoutUnavailable'),
      }
    }
  }

  /** the grid canvas Page Layout covers (the formula bar and sheet tabs stay usable) */
  function gridCanvas(): HTMLElement | null {
    const runtime = univerRef.current
    const workbook = runtime?.univerAPI.getActiveWorkbook()
    if (!runtime || !workbook) return null
    try {
      return (
        runtime.univer
          .__getInjector()
          .get(PageLayoutRenderManager)
          .getRenderById(workbook.getId())
          ?.engine.getCanvasElement() ?? null
      )
    } catch {
      return null
    }
  }

  /** a Page Layout click: select the cell; a double-click edits it back in Normal view */
  function selectPageLayoutCell(row: number, column: number, open: boolean): void {
    const sheet = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()
    if (!sheet) return
    try {
      sheet.getRange(row, column, 1, 1).activate()
      setPageLayoutActiveCell({ row, column })
      if (open) setPageLayoutView(false)
    } catch (error) {
      console.error('Page Layout cell selection failed', error)
    }
  }

  function definedNameRows(): {
    names: DefinedNameRow[]
    sheets: { id: string; name: string }[]
    activeSheetId: string | null
  } {
    const workbook = univerRef.current?.univerAPI.getActiveWorkbook()
    const activeSheetId = workbook?.getActiveSheet()?.getSheetId() ?? null
    const sheets =
      workbook?.getSheets().map((sheet) => ({
        id: sheet.getSheetId(),
        name: sheet.getSheetName(),
      })) ?? []
    const sheetNames = new Map(sheets.map((sheet) => [sheet.id, sheet.name]))
    const names = univerDefinedNames(univerRef.current).map((defined) => {
      const localSheetId = defined.getLocalSheetId()
      const scoped = localSheetId !== undefined && localSheetId !== 'AllDefaultWorkbook'
      return {
        name: defined.getName(),
        ref: defined.getFormulaOrRefString(),
        scopeSheetId: scoped ? localSheetId : null,
        scopeLabel: scoped ? (sheetNames.get(localSheetId) ?? localSheetId) : t('appScopeWorkbook'),
      }
    })
    return { names, sheets, activeSheetId }
  }

  function handleDefinedNameAction(action: DefinedNameAction): string | null {
    const runtime = univerRef.current
    const workbook = runtime?.univerAPI.getActiveWorkbook()
    if (!workbook || !lazyWorkbookRef.current) {
      return t('appNamesNeedFile')
    }
    try {
      if (action.kind === 'add') {
        const wb = workbook as unknown as {
          newDefinedNameBuilder(): {
            load(param: Record<string, unknown>): { build(): unknown }
          }
          insertDefinedNameBuilder(param: unknown): void
        }
        wb.insertDefinedNameBuilder(
          wb
            .newDefinedNameBuilder()
            .load({
              name: action.name,
              formulaOrRefString: action.ref.replace(/^=/, ''),
              localSheetId: action.sheetId ?? 'AllDefaultWorkbook',
            })
            .build(),
        )
      } else {
        const target = univerDefinedNames(runtime).find((defined) => {
          const localSheetId = defined.getLocalSheetId()
          const scoped = localSheetId !== undefined && localSheetId !== 'AllDefaultWorkbook'
          const scopeSheetId = scoped ? localSheetId : null
          const originalName = action.kind === 'update' ? action.originalName : action.name
          return defined.getName() === originalName && scopeSheetId === action.scopeSheetId
        })
        if (!target) return t('appNameGone')
        if (action.kind === 'remove') {
          target.delete()
        } else {
          if (action.name !== action.originalName) target.setName(action.name)
          target.setRef(action.ref.replace(/^=/, ''))
        }
      }
    } catch (error: unknown) {
      return error instanceof Error ? error.message : t('appNameApplyFailed')
    }
    setMessage(t('appNamesUpdated'))
    return null
  }

  /// Effective protection of the active sheet: journal override, else file
  /// state; null while unknown (still indexing) or in the demo workbook.
  function sheetProtectionEcho(): { protected: boolean; hasPassword: boolean } | null {
    const state = lazyWorkbookRef.current
    const sheetId = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    if (!state || !sheetId) return null
    const info = effectiveSheetProtection(state, sheetId)
    return info ? { protected: info.protected, hasPassword: info.hasPassword } : null
  }

  async function protectActiveSheet(request: {
    password: string | null
    allow: SheetProtectionAllow
  }): Promise<string | null> {
    const sheetId = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    if (!sheetId) return t('appProtectionNeedsFile')
    const outcome = await runUiOps(
      [
        {
          op: 'protect_sheet',
          sheetId,
          protected: true,
          allow: request.allow,
          ...(request.password ? { password: request.password } : {}),
        },
      ],
      t('appProtectionWillWrite'),
    )
    return outcome.ok ? null : (outcome.reason ?? t('appApplyTxFailed'))
  }

  async function unprotectActiveSheet(password: string): Promise<string | null> {
    const sheetId = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    if (!sheetId) return t('appProtectionNeedsFile')
    const outcome = await runUiOps(
      [{ op: 'protect_sheet', sheetId, protected: false, password }],
      t('appProtectionWillRemove'),
    )
    return outcome.ok ? null : (outcome.reason ?? t('appApplyTxFailed'))
  }

  function workbookProtectionEcho(): boolean | null {
    const state = lazyWorkbookRef.current
    if (!state) return null
    return workbookStructureLocked(state)
  }

  /// The active sheet's allow-edit ranges, or an error the dialog surfaces.
  function protectedRangesSnapshot(): {
    ranges: readonly {
      name: string
      sqref: string
      hasPassword: boolean
      /** the hash, when this session computed it; a file's own hashes stay in the file */
      password?: SheetPasswordHash
    }[]
    error: string | null
  } {
    const state = lazyWorkbookRef.current
    const sheetId = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    if (!state || !sheetId) return { ranges: [], error: t('appProtectionNeedsFile') }
    const file = state.sheetProtectedRanges.get(sheetId)
    if (!file && !state.editJournal.sheets.added.has(sheetId)) {
      return { ranges: [], error: t('appProtectionNeedsIndexed') }
    }
    return { ranges: file ?? [], error: null }
  }

  async function applyProtectedRanges(
    ranges: readonly { name: string; sqref: string; password?: string }[],
  ): Promise<string | null> {
    const state = lazyWorkbookRef.current
    const sheetId = univerRef.current?.univerAPI.getActiveWorkbook()?.getActiveSheet()?.getSheetId()
    if (!state || !sheetId) return t('appProtectionNeedsFile')
    const snapshot = protectedRangesSnapshot()
    if (snapshot.error !== null) return snapshot.error
    // A rewrite cannot preserve password hashes it does not know; fail closed.
    // A hash this session computed travels in the request and survives.
    if (snapshot.ranges.some((range) => range.hasPassword && range.password === undefined)) {
      return t('appRangesPasswordBlocked')
    }
    const kept = new Map(snapshot.ranges.map((range) => [range.name, range]))
    const hashed = await Promise.all(
      ranges.map(async (range) => {
        if (range.password) {
          return {
            name: range.name,
            sqref: range.sqref,
            hasPassword: true,
            password: await hashSheetPassword(range.password),
          }
        }
        const prior = kept.get(range.name)
        if (prior?.password !== undefined) {
          return {
            name: range.name,
            sqref: range.sqref,
            hasPassword: true,
            password: prior.password,
          }
        }
        return { name: range.name, sqref: range.sqref, hasPassword: false }
      }),
    )
    state.sheetProtectedRanges.set(sheetId, hashed)
    recordProtectedRangesChange(state.editJournal, sheetId)
    setPendingEdits(journalSize(state.editJournal))
    setMessage(t('appRangesRecorded', { count: ranges.length }))
    return null
  }
}
