export type {
  AiCustomCompat,
  AiCustomEndpoint,
  AiCustomModelProfile,
  AiCustomProfile,
  AiCustomProtocol,
  AiChatRequest,
  AiChatResponse,
  AiImageSource,
  AiModelEntry,
  AiModelSelection,
  CodexModelCatalog,
  AiProviderConfig,
  AiProviderId,
  AiProviderMeta,
  AiProviderProfile,
  AiSettings,
  AiSettingsV2,
  AiStreamChunk,
  AiStreamRequest,
  AiStreamRequestV2,
  AiTokenUsage,
  AiWireProtocol,
  ChaOfficeAccountStatus,
  LegacyAiSettings,
} from './types'
export {
  AI_PROVIDERS,
  CHAOFFICE_LLM_BASE_URLS,
  DEFAULT_MAX_OUTPUT_TOKENS,
  MAX_MAX_OUTPUT_TOKENS,
  MIN_MAX_OUTPUT_TOKENS,
  activeProvider,
  clampMaxOutputTokens,
  defaultAiSettings,
  maxOutputTokensOf,
  resolveAiSettings,
} from './providers'
export { AI_PROVIDER_ADAPTERS, getProviderAdapter, modelLacksVision, normalizeBaseUrl } from './registry'
export type {
  AiProtocol,
  ProviderAdapter,
  ProviderCapabilities,
  ResolvedEndpoint,
} from './registry'
export { sanitizeAiSettings, sanitizeCliPath, validCliPath } from './ai-settings-guard'
export {
  activeCustomEndpoint,
  customEndpointLabel,
  newCustomEndpointId,
  removeCustomEndpoint,
  resolveCustomEndpoints,
  selectCustomEndpoint,
  upsertCustomEndpoint,
} from './custom-endpoints'
export {
  AI_CUSTOM_PROTOCOLS,
  declaredModelProfile,
  normalizeCustomProfile,
  resolveCustomProfile,
} from './custom-profile'
export type { ResolvedCustomProfile } from './custom-profile'
export { resolveProfileCredential } from './credential-env'
export type { EnvLookup } from './credential-env'
export {
  AI_MEDIA_PROVIDERS,
  GEMINI_MEDIA_BASE_URL,
  OPENAI_IMAGES_BASE_URL,
  activeMediaConfig,
  activeMediaProvider,
  defaultAiMediaSettings,
  getMediaProviderMeta,
  imageGenerationAvailable,
  mediaAnalysisAvailable,
  mediaConfigUsable,
  providerHasCapability,
  resolveAiMediaSettings,
  videoAnalysisAvailable,
} from './media'
export type { MediaCapability } from './media'
export {
  AI_SEARCH_PROVIDERS,
  activeSearchProvider,
  defaultAiSearchSettings,
  resolveAiSearchSettings,
} from './search-settings'
export {
  analyzeMediaWithProvider,
  generateImageWithProvider,
  sniffImageMime,
  testMediaProvider,
} from './media-protocols'
export type {
  AnalyzeMediaInput,
  ByokMediaProviderId,
  GenerateImageInput,
  MediaBlob,
} from './media-protocols'
export {
  isThinkingEffort,
  resolveThinkingEffort,
  thinkingShapeFor,
  THINKING_LEVELS,
  type ThinkingEffort,
  type ThinkingShape,
} from './thinking-effort'
export { chatForProvider, chatResolved } from './chat'
export { setAiUserAgent, setGskAppId, setRescueFetch } from './fetch'
export {
  capabilityBlockers,
  functionCallingVerdict,
  maxOutputTokensFor,
  geminiThinkingBudget,
  resolveModelCapabilities,
  IMAGE_GEN_VENDOR_IDS,
  VIDEO_GEN_VENDOR_IDS,
} from './capabilities'
export type { ModelCapabilities, ModelCapabilityQuery, CapabilityVerdict } from './capabilities'
export { isAiNetworkError } from './network-error'
export { isAiOverloadedError } from './overload-error'
export { isAiRegionBlockedError } from './region-error'
export { parseOutputCapRejection } from './output-cap'
export { AiCreditsError, sseLines, streamForProvider, streamResolved } from './stream'
export type { StreamCallbacks } from './stream'
export {
  AI_CHAT_RESPONSE_TIMEOUT_MS,
  AI_CONNECT_TIMEOUT_MS,
  AI_IDLE_TIMEOUT_MS,
  AI_WATCHDOG_HEARTBEAT_MS,
  AI_WATCHDOG_MAX_TIMEOUT_MS,
  AiTimeoutError,
  createEndpointWatchdog,
  createStreamWatchdog,
} from './watchdog'
export type { StreamWatchdog } from './watchdog'
// ---- settings v2 ----
export type { AiDefaultKind, ResolvedModelCall, StoredAiSettings } from './settings-v2'
export {
  DEFAULT_KIND_TYPES,
  defaultSettingsV2,
  enabledChatModels,
  findProfile,
  resolveDefaultModel,
  chaofficeEndpointFor,
  chaofficeProfile,
  isChatModel,
  isImageGenModel,
  isVideoGenModel,
  migrateSettingsV2,
  modelAcceptsImages,
  pickImageModel,
  resolveChatCurrentModel,
  resolveCurrentModel,
  resolveModelCall,
} from './settings-v2'
export type { AiModelType } from './model-type'
export { TYPE_ORDER, groupByType, inferModelType, matchesModelType } from './model-type'
export {
  SEARCH_PLATFORMS,
  capabilityDefaultSelection,
  capabilityVendorRefreshable,
  capabilityVendorRows,
  modelHasCapability,
  profileCapabilityModels,
  resolveCapabilityDefault,
} from './capability-tree'
export type { AiCapabilityKind, SearchPlatformKind, SearchPlatformMeta } from './capability-tree'
export type { VendorCatalogEntry } from './vendor-catalog'
export {
  NO_MODELS_API,
  VENDORS,
  VENDOR_BY_ID,
  VENDOR_GROUPS,
  harnessKeyRefFor,
  harnessRouteFor,
} from './vendor-catalog'
export type { DiscoveryTarget } from './discovery'
export { discoverModels } from './discovery'
export type { ImageGenRequest, ImageGenResult } from './imagegen'
export { generateImageWithModel } from './imagegen'
export type { MediaModelKind, ResolveMediaCapabilityOptions } from './capability-runtime'
export { hasMediaCapability, resolveMediaCapability } from './capability-runtime'
export { resolveMediaCapabilityChain } from './capability-runtime'
export type { UnderstandMediaInput } from './understand'
export { understandMediaWithModel } from './understand'
export type { SpeechSynthesisInput, SpeechSynthesisResult } from './tts'
export { pcm16ToWav, synthesizeSpeechWithModel } from './tts'
export type { TranscriptionInput } from './asr'
export { transcribeWithModel } from './asr'
export type {
  MediaJobAdapter,
  MediaJobPollResult,
  MediaJobRequest,
  MediaJobResult,
} from './media-jobs'
export { getMediaJobAdapter, registerMediaJobAdapter, runMediaJob } from './media-jobs'
export type { MediaParamField, MediaParamSpec } from './media-params'
export { imageParamSpec, videoParamSpec } from './media-params'
export type {
  AiSettingsSource,
  DshFileReader,
  FileSourceFs,
  HarnessRpc,
  HarnessSourceDeps,
} from './settings-source'
export {
  createFileSource,
  createHarnessSource,
  harnessDefaultPatch,
  parseHarnessCredentials,
  parseHarnessProviders,
  resolveHarnessSecret,
} from './settings-source'
export {
  CHATOP_LOCAL_AGENT_ID,
  CHATOP_LOCAL_KEY_REF,
  CHATOP_LOCAL_PROFILE_ID,
  chatopCapsHeuristic,
  chatopLocalModels,
  parseChatopLocalSource,
  parseChatopProxyKey,
  readChatopLocalSource,
} from './chatop-local'
export type { ChatopLocalModelInfo, ChatopLocalSource } from './chatop-local'
export { KEEP_KEY, createAiRuntime } from './runtime'
export type { AiRuntime, AiRuntimeDeps, AiRuntimeChaOffice } from './runtime'
export type { LocalToolStatus, LocalToolOpResult } from './local-tool'

export type {
  KbChain,
  KbCitation,
  KbDocInfo,
  KbDocRecord,
  KbHit,
  KbHttpClient,
  KbInfo,
  KbStatus,
} from './kb-client'
export { buildKbContext, createKbHttpClient, isKbStatus, KbError, mergeKbHits } from './kb-client'
export type { KbDiscoveryOptions, KbDiscoveryResult, KbDiscoverySource } from './kb-discovery'
export { discoverHarnessKb } from './kb-discovery'
