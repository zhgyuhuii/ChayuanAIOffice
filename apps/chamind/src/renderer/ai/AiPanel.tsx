// src/renderer/ai/AiPanel.tsx
// LOCAL(2026-12-04, base apps/html ai/AiPanel.tsx): chaMind 左侧对话栏——与 html
// 编辑器同构的多会话面板（PanelTabs 会话页签 + 新对话 + 历史浮层 + AiComposer +
// ModelPickerButton + Markdown + 步骤卡 + 版本回滚），内核 AgentLoop，技能换成
// chamind-skill（导图读写）+ search（联网）。html 的附件/知识库/技能/简报问卷/
// 编辑队列等文档专属卡片不在本端（依赖 html 的附件面），其余逐项对齐。

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { AgentLoop, composeSkills } from '@chaoffice/agent-core'
import type { AiSettingsV2 } from '@chaoffice/ai-provider'
import { defaultSettingsV2 } from '@chaoffice/ai-provider/browser'
import type { XMindSheet } from '@chaoffice/chamind-core'
import {
  AI_CONTINUE_INSTRUCTION,
  AI_QUEUE_LABELS,
  AiComposer,
  AiHistoryPopover,
  AiQueueStrip,
  AiScopeQuote,
  AiTabConfirm,
  AiTypingIndicator,
  AiUsageChip,
  AiConversationsEmpty,
  Markdown,
  MessageActions,
  ModelPickerButton,
  PanelTabs,
  addTokenUsage,
  useAiConversations,
  useChatRunQueue,
  type AiActiveTab,
  type AiScopeQuoteData,
  type AiTokenUsageView,
  type DockChrome,
  type MarkdownNav,
} from '@chaoffice/ui'
import { aiLangDirective, useI18n, type StringKey } from '../i18n/locale'
import { DOC_NAV_SCHEME, parseDocNavHref } from './doc-nav'
import { chamindModelBridge } from './model-bridge'
import { createChamindSkill, type ChamindDocAccess } from './chamind-skill'
import { createSearchSkill } from './search-skill'
import { createChamindTransport } from './transport'

// 惰性加载：模型设置页（含厂商 logo 组）只在打开时拉取，不进启动图
const ModelSettingsPage = lazy(() =>
  import('@chaoffice/ui/ModelSettingsPage').then((m) => ({ default: m.ModelSettingsPage })),
)

const MAX_SNAPSHOTS = 20
const TOOL_OUTPUT_MAX_CHARS = 2000

interface ToolActivity {
  name: string
  summary: string
  /** still executing: rendered as a spinner chip, replaced in place when the tool finishes */
  running?: boolean
  isError?: boolean
  output?: string
}

interface ChatEntry {
  role: 'user' | 'assistant'
  text: string
  /** LOCAL(2026-09-21, d8201ad0): D10 —— 恢复的被中断轮次 */
  interrupted?: boolean
  streaming?: boolean
  isError?: boolean
  /** the run failed and this user message was rolled back out of the model context */
  undelivered?: boolean
  /** instruction actually sent when it differs from the bubble text (preset protocol text); retries resend this */
  instruction?: string
  tools?: ToolActivity[]
  /** the topic this user message targeted, frozen at send */
  scope?: AiScopeQuoteData
  /** tokens the provider billed for this reply, summed across its turns (absent when unreported) */
  usage?: AiTokenUsageView
}

/** the whole workbook: one snapshot is the exact rollback unit of an AI run */
export interface ChamindSnapshot {
  sheets: XMindSheet[]
  activeSheet: number
}

interface Snapshot {
  label: string
  time: string
  doc: ChamindSnapshot
}

/** Preset instruction (ribbon AI buttons); a new nonce triggers one auto-send */
export interface AiPreset {
  text: string
  nonce: number
  /** what the chat bubble shows when the instruction itself carries protocol text */
  displayText?: string
}

export interface ChamindAiDeps {
  /** live map access for the skill's tools */
  access: ChamindDocAccess
  getSnapshot(): ChamindSnapshot
  restoreSnapshot(snapshot: ChamindSnapshot): void
  /** the user sent a request (the text as shown in the bubble) */
  onPrompt(text: string): void
  /** fired when a run with at least one mutation finishes (autosave hook) */
  onRunDone(mutated: boolean): void
  /** [标题](chamindnav://topicId) citation clicked */
  navigateTo(topicId: string): void
}

/** command handle the outer panel holds per conversation (plan §4.3) */
export interface ChamindConversationHandle {
  stop(): Promise<void>
  send(text: string, displayText?: string): void
  /** busy 时落 composer，空闲直接发送（ribbon 预设语义） */
  assist(text: string): void
  setDraft(text: string): void
}

/** a queued message keeps the selection it was typed against (undefined = none) */
interface QueueMeta {
  scope: AiScopeQuoteData | undefined
}

function AiConversationBody({
  deps,
  conversation,
}: {
  deps: ChamindAiDeps
  conversation: {
    chatId: string
    projectId: string | null
    onRunningChange: (running: boolean) => void
    onFirstMessage: (text: string) => void
    onTurnEnd: () => void
    onRegister: (handle: ChamindConversationHandle) => void
    onUnregister: () => void
  }
}): ReactElement {
  const { lang, t } = useI18n()
  const [chat, setChat] = useState<ChatEntry[]>([])
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const chatRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottomRef = useRef(true)
  const sendSeqRef = useRef(0)

  const settingsRef = useRef<AiSettingsV2 | null>(null)
  const [panelSettings, setPanelSettings] = useState<AiSettingsV2>(() => defaultSettingsV2())
  const [modelSettingsOpen, setModelSettingsOpen] = useState(false)
  const refreshPanelSettings = async () => {
    try {
      setPanelSettings(await chamindModelBridge.getSettings())
    } catch {
      /* keep the last known settings */
    }
  }
  useEffect(() => {
    void refreshPanelSettings()
  }, [])

  const mountedRef = useRef(true)
  const langRef = useRef(lang)
  langRef.current = lang
  const depsRef = useRef(deps)
  depsRef.current = deps
  /** instruction of the in-flight run, labels its rollback snapshot */
  const runInstructionRef = useRef('')
  /** what the user saw for that instruction */
  const runDisplayRef = useRef('')
  /** the scope quote of the last send, carried over by the header retry */
  const lastScopeRef = useRef<AiScopeQuoteData | undefined>(undefined)
  const runMutatedRef = useRef(false)
  /** tool activity of the whole run, for transcript persistence */
  const runToolsRef = useRef<ToolActivity[]>([])
  /** tokens billed so far in the in-flight run (summed across turns) */
  const runUsageRef = useRef<AiTokenUsageView | undefined>(undefined)
  /** tokens billed across the panel's session (the composer chip) */
  const [sessionUsage, setSessionUsage] = useState<AiTokenUsageView | undefined>(undefined)

  const patchLast = (patch: Partial<ChatEntry> | ((last: ChatEntry) => Partial<ChatEntry>)) => {
    setChat((prev) => {
      const next = [...prev]
      const last = next[next.length - 1]
      if (!last || last.role !== 'assistant') return prev
      next[next.length - 1] = { ...last, ...(typeof patch === 'function' ? patch(last) : patch) }
      return next
    })
  }

  const persistMessage = (
    role: 'user' | 'assistant',
    text: string,
    tools?: ToolActivity[],
    scope?: AiScopeQuoteData,
    interrupted?: boolean,
    usage?: { inputTokens?: number; outputTokens?: number },
  ) => {
    const api = window.projectApi
    const ids = conversation
    if (!api || !ids.projectId) return
    void api
      .appendChat({
        projectId: ids.projectId,
        chatId: ids.chatId,
        role,
        text,
        ...(interrupted ? { interrupted: true } : {}),
        ...(usage ? { usage } : {}),
        ...(tools && tools.length > 0 ? { tools } : {}),
        ...(scope ? { scope } : {}),
      })
      .catch(() => {
        /* persistence failures are silent */
      })
  }

  // The loop is built once; every mutable value goes through a ref getter
  const transportRef = useRef<ReturnType<typeof createChamindTransport> | null>(null)
  if (!transportRef.current) {
    // the request carries only the selection; the owning main process resolves profile + secret
    transportRef.current = createChamindTransport(() => settingsRef.current!.currentModel!)
  }

  const loopRef = useRef<AgentLoop<ChamindSnapshot> | null>(null)
  /** messages buffered for the lazy loop (D10/D11 hard chain) */
  const bufferedRestoreRef = useRef<Array<{ role: 'user' | 'assistant'; text: string }> | null>(null)
  /** the loop's streamed text so far — the interrupted persist keeps this half turn (D10) */
  const halfTextRef = useRef('')
  /** loop 惰性构造（首次 send 才建） */
  const ensureLoop = (): AgentLoop<ChamindSnapshot> | null => {
    if (loopRef.current) return loopRef.current
    if (!transportRef.current) return null
    loopRef.current = new AgentLoop<ChamindSnapshot>({
      transport: transportRef.current,
      skill: composeSkills('chamind+search', '', [createChamindSkill(depsRef.current.access), createSearchSkill()]),
      captureSnapshot: () => depsRef.current.getSnapshot(),
      systemSuffix: () => aiLangDirective(langRef.current),
      events: {
        onText: (text) => {
          if (text) halfTextRef.current = text
          patchLast({ text })
        },
        onToolStart: (call) => {
          // Live "running" chip: replaced in place by onToolExecuted
          patchLast((last) => ({
            tools: [...(last.tools ?? []), { name: call.name, summary: call.name.replace(/[_-]+/g, ' '), running: true }],
          }))
        },
        onToolExecuted: ({ call, execution, snapshotBefore }) => {
          if (execution.mutated) runMutatedRef.current = true
          if (snapshotBefore !== undefined) {
            const label = runInstructionRef.current.slice(0, 40)
            const time = new Date().toLocaleTimeString([langRef.current], { hour: '2-digit', minute: '2-digit' })
            setSnapshots((prev) => [...prev, { label, time, doc: snapshotBefore }].slice(-MAX_SNAPSHOTS))
          }
          const activity: ToolActivity = {
            name: call.name,
            summary: execution.summary,
            isError: execution.isError,
            output: execution.output?.slice(0, TOOL_OUTPUT_MAX_CHARS),
          }
          runToolsRef.current.push(activity)
          patchLast((last) => {
            // Swap out the running placeholder pushed by onToolStart (parse-fail calls have none)
            const tools = [...(last.tools ?? [])]
            if (tools.at(-1)?.running) tools.pop()
            return { tools: [...tools, activity] }
          })
        },
        onTurnEnd: () => {
          patchLast({ streaming: false })
          setChat((prev) => [...prev, { role: 'assistant', text: '', streaming: true }])
        },
        onUsage: (usage) => {
          runUsageRef.current = addTokenUsage(runUsageRef.current, usage)
          setSessionUsage((prev) => addTokenUsage(prev, usage))
          patchLast({ usage: runUsageRef.current })
        },
        onDone: ({ text, cancelled, turnLimit, truncated }) => {
          const base = turnLimit
            ? [text, t('aiTurnLimit')].filter(Boolean).join('\n\n')
            : text || (cancelled ? t('aiStopped') : '')
          // A reasoning model can spend the whole output budget on thinking and close the turn
          // with no prose at all — name the truncation instead of a bare "(no reply)"
          const final = truncated ? [base, t('aiTruncatedNote')].filter(Boolean).join('\n\n') : base
          patchLast((last) => ({
            streaming: false,
            text: final || (last.tools?.length ? last.text : t('aiNoReply')),
            // A stop mid-tool can leave a running placeholder behind — drop it
            tools: last.tools?.filter((tl) => !tl.running),
          }))
          persistMessage('assistant', final, runToolsRef.current, undefined, undefined, runUsageRef.current)
          // D10 —— 取消的轮次照常落盘（半截文本 + 工具活动）
          if (cancelled) {
            const half = halfTextRef.current
            if ((half && half.trim()) || runToolsRef.current.length > 0) {
              persistMessage('assistant', half, runToolsRef.current, undefined, true, runUsageRef.current)
            }
          }
          conversation.onTurnEnd()
          depsRef.current.onRunDone(runMutatedRef.current)
          setBusy(false)
        },
        onError: (error) => {
          // once a tool ran the message was delivered; a later turn failing is not a send failure
          const undelivered = runToolsRef.current.length === 0
          setChat((prev) => {
            const next = [...prev]
            for (let i = undelivered ? next.length - 1 : -1; i >= 0; i--) {
              const entry = next[i]!
              if (entry.role === 'user') {
                next[i] = { ...entry, undelivered: true }
                break
              }
            }
            const last = next.at(-1)
            if (last?.role === 'assistant') {
              next[next.length - 1] = {
                ...last,
                streaming: false,
                text: error,
                isError: true,
                tools: last.tools?.filter((tl) => !tl.running),
              }
            }
            return next
          })
          setBusy(false)
        },
      },
    })
    const built = loopRef.current
    if (built && bufferedRestoreRef.current && bufferedRestoreRef.current.length > 0) {
      built.restore(bufferedRestoreRef.current)
      bufferedRestoreRef.current = null
    }
    return loopRef.current
  }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      loopRef.current?.cancel()
    }
  }, [])

  // ── chat-history persistence: bind to the conversation, restore prior transcript ─
  // 会话实例 loadChat limit 10_000 全量装载（D11）→ 缓冲 → 首次 send 建 loop 时 restore 灌回（D10）
  const historyLoadedRef = useRef(false)
  useEffect(() => {
    const api = window.projectApi
    if (!api || !conversation.projectId) return
    let disposed = false
    void api
      .loadChat({ projectId: conversation.projectId, chatId: conversation.chatId, limit: 10_000 })
      .then((msgs) => {
        if (disposed || msgs.length === 0 || historyLoadedRef.current) return
        historyLoadedRef.current = true
        // 会话 chip 从落盘的逐消息用量求和恢复
        let restoredUsage: AiTokenUsageView | undefined
        for (const m of msgs) if (m.usage) restoredUsage = addTokenUsage(restoredUsage, m.usage)
        if (restoredUsage) setSessionUsage(restoredUsage)
        setChat(
          msgs.map((m) => ({
            role: m.role,
            text: m.text,
            interrupted: m.interrupted === true,
            tools: m.tools?.map((tool) => ({
              name: tool.name,
              summary: tool.summary,
              isError: tool.isError,
              output: tool.output ? tool.output.slice(0, TOOL_OUTPUT_MAX_CHARS) : undefined,
            })),
            ...(m.scope ? { scope: m.scope } : {}),
          })),
        )
        bufferedRestoreRef.current = msgs.map((m) => ({ role: m.role, text: m.text }))
        const firstUser = msgs.find((m) => m.role === 'user')
        if (firstUser) conversation.onFirstMessage(firstUser.text)
      })
      .catch(() => {
        /* history load failures are silent */
      })
    return () => {
      disposed = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stickToBottomRef.current) chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight })
  }, [chat, busy])

  const onChatScroll = (): void => {
    const el = chatRef.current
    if (!el) return
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
  }

  /** false when nothing was started (empty text or a run already active) */
  const send = (text: string, displayText?: string, queued?: QueueMeta): boolean => {
    const instruction = text.trim()
    const loop = ensureLoop()
    if (!instruction || !loop || loop.busy) return false
    stickToBottomRef.current = true
    runInstructionRef.current = instruction
    runDisplayRef.current = displayText ?? instruction
    // the selected topic is frozen with the message: later selection changes never re-label it
    const scope = queued ? queued.scope : scopeOf()
    lastScopeRef.current = scope
    runMutatedRef.current = false
    runToolsRef.current = []
    runUsageRef.current = undefined
    depsRef.current.onPrompt(displayText ?? instruction)
    setChat((prev) => [
      ...prev,
      { role: 'user', text: displayText ?? instruction, instruction: displayText ? instruction : undefined, scope },
      { role: 'assistant', text: '', streaming: true },
    ])
    setPrompt('')
    setBusy(true)
    persistMessage('user', displayText ?? instruction, undefined, scope)
    conversation.onFirstMessage(displayText ?? instruction)
    // Stop / New chat during the pre-run read (settings) bumps the sequence; a stale send never starts the loop
    const seq = ++sendSeqRef.current
    void (async () => {
      try {
        settingsRef.current = await window.chamindApi.getAiSettings()
        if (!mountedRef.current || seq !== sendSeqRef.current) return
        if (!settingsRef.current.currentModel) throw new Error(t('aiCmNoModel'))
        await loop.run(instruction)
      } catch (err) {
        // a send cancelled during its pre-run read must not paint its error onto a later turn's bubble
        if (!mountedRef.current || seq !== sendSeqRef.current) return
        patchLast({
          streaming: false,
          text: err instanceof Error ? err.message : String(err),
          isError: true,
        })
        setBusy(false)
      }
    })()
    return true
  }

  /** the selected topic as the bubble's scope quote (frozen at send) */
  const scopeOf = (): AiScopeQuoteData | undefined => {
    const picked = depsRef.current.access.getSelectionScope()
    return picked ? { label: t('aiScopeElement', { tag: picked.title }), text: picked.notes || undefined } : undefined
  }

  /** Enter while a reply runs: the draft joins the queue above the composer */
  const msgQueue = useChatRunQueue<QueueMeta>({
    busy,
    submit: (text, meta) => {
      const loop = loopRef.current
      if (!loop || loop.busy) return false
      return send(text, undefined, meta)
    },
  })
  const enqueueDraft = (): void => {
    const text = prompt.trim()
    if (!text) return
    msgQueue.enqueue(text, { scope: scopeOf() })
    setPrompt('')
  }

  /** pre-run send in flight: cancelling it drops the empty reply and marks the message undelivered */
  const cancelPendingSend = (): void => {
    sendSeqRef.current++
    setChat((prev) => {
      const last = prev.at(-1)
      if (!last || last.role !== 'assistant' || !last.streaming || last.text) return prev
      const rest = prev.slice(0, -1)
      const user = rest.at(-1)
      if (user?.role === 'user') rest[rest.length - 1] = { ...user, undelivered: true }
      return rest
    })
    setBusy(false)
  }

  const stop = (): void => {
    msgQueue.hold()
    const loop = loopRef.current
    if (loop?.busy) loop.cancel()
    else cancelPendingSend()
  }

  const busyRef = useRef(false)
  const idleWaitersRef = useRef<Array<() => void>>([])
  useEffect(() => {
    busyRef.current = busy
    conversation.onRunningChange(busy)
    if (!busy) {
      const waiters = idleWaitersRef.current
      idleWaitersRef.current = []
      for (const w of waiters) w()
    }
  }, [busy, conversation])

  // stop-then-close（D5/D10）——确认后先 stop 再 close
  const stopConversation = async (): Promise<void> => {
    stop()
    if (!busyRef.current) return
    await new Promise<void>((resolve) => idleWaitersRef.current.push(resolve))
  }
  const stopRef = useRef(stopConversation)
  stopRef.current = stopConversation

  const sendRef = useRef(send)
  sendRef.current = send
  const handleRef = useRef<ChamindConversationHandle | null>(null)
  if (!handleRef.current) {
    handleRef.current = {
      stop: () => stopRef.current(),
      send: (text, displayText) => {
        void sendRef.current(text, displayText)
      },
      assist: (text) => {
        if (loopRef.current?.busy) setPrompt(text)
        else void sendRef.current(text)
      },
      setDraft: (text) => {
        setPrompt(text)
        window.setTimeout(() => inputRef.current?.focus(), 0)
      },
    }
  }
  useEffect(() => {
    conversation.onRegister(handleRef.current!)
    return () => conversation.onUnregister()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const retry = (): void => {
    // a retry of an undelivered bubble re-sends the original instruction against its frozen scope
    const frozen = lastScopeRef.current
    send(runInstructionRef.current, runDisplayRef.current, { scope: frozen })
  }

  // D10 续作入口（半截轮次恢复后「继续」）
  const continueRun = (): void => void send(AI_CONTINUE_INSTRUCTION)

  /** [标题](chamindnav://topicId) links in replies select that topic */
  const docNav: MarkdownNav = {
    scheme: DOC_NAV_SCHEME,
    onNavigate: (href) => {
      const id = parseDocNavHref(href)
      if (id !== null) depsRef.current.navigateTo(id)
    },
  }

  const copyMessage = (text: string, idx: number): void => {
    void navigator.clipboard.writeText(text)
    setCopiedIdx(idx)
    window.setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1200)
  }

  const rollback = (snapshot: Snapshot): void => {
    if (busy) return
    depsRef.current.restoreSnapshot(snapshot.doc)
    setSnapshots((prev) => prev.filter((s) => s !== snapshot))
  }

  const starters: Array<[StringKey, StringKey]> = [
    ['aiCmStarterBuild', 'aiCmStarterBuildPrompt'],
    ['aiCmStarterPlan', 'aiCmStarterPlanPrompt'],
    ['aiCmStarterOutline', 'aiCmStarterOutlinePrompt'],
    ['aiCmStarterIdea', 'aiCmStarterIdeaPrompt'],
  ]
  const lastEntry = chat[chat.length - 1]

  return (
    <div
      className="ai-conversation"
      style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}
      dir={lang === 'ar' || lang === 'he' ? 'rtl' : undefined}
    >
      <div className="ai-chat" ref={chatRef} onScroll={onChatScroll}>
        {chat.length === 0 && (
          <div className="ai-chat-empty">
            <div className="ai-chat-empty-title">{t('aiEmptyTitle')}</div>
            <div className="ai-chat-empty-body">{t('aiEmptyBody')}</div>
            <div className="ai-starter-list">
              {starters.map(([label, promptKey]) => (
                <button
                  key={label}
                  className="ai-starter"
                  onClick={() => {
                    setPrompt(t(promptKey))
                    inputRef.current?.focus()
                  }}
                >
                  {t(label)}
                </button>
              ))}
            </div>
          </div>
        )}
        {chat.map((entry, i) => {
          if (entry.role === 'user') {
            return (
              <div key={i} className="ai-msg ai-msg-user">
                {entry.scope && <AiScopeQuote scope={entry.scope} />}
                <span dir="auto">{entry.text}</span>
                {entry.undelivered && (
                  <div className="ai-msg-undelivered">
                    {t('aiUndelivered')}
                    {!busy && (
                      <button className="ai-retry-btn" onClick={retry}>
                        {t('aiRetry')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          }
          const hasTools = (entry.tools?.length ?? 0) > 0
          if (!entry.text && !entry.streaming && !hasTools) return null
          const isLast = i === chat.length - 1
          // Action row appears once per completed reply: on the turn's final segment only
          const nextEntry = chat[i + 1]
          const turnEnded = nextEntry ? nextEntry.role === 'user' : !busy
          const showToolbar = !entry.streaming && turnEnded && !!entry.text && !entry.isError
          return (
            <div
              key={i}
              className={`ai-msg ai-msg-assistant${entry.isError ? ' ai-msg-error' : ''}${entry.streaming ? ' ai-msg-streaming' : ''}`}
            >
              {!entry.text && entry.streaming ? (
                <span className="ai-typing-row">
                  <AiTypingIndicator label={hasTools ? t('aiWorking') : t('aiThinking')} />
                </span>
              ) : (
                entry.text && (
                  <div dir="auto">
                    <Markdown text={entry.text} navs={[docNav]} />
                  </div>
                )
              )}
              {entry.role === 'assistant' && !entry.streaming && entry.text && (
                <MessageActions text={entry.text} fileNameStem="ai-reply" />
              )}
              {hasTools && <ToolChipList tools={entry.tools!} />}
              {entry.interrupted && <span className="ai-msg-interrupted-badge">{t('aiTurnInterrupted')}</span>}
              {entry.usage && (
                <div className="ai-message-usage">
                  <AiUsageChip usage={entry.usage} lang={lang} />
                </div>
              )}
              {showToolbar && (
                <div className="ai-msg-toolbar">
                  <button
                    className="ai-msg-tool-btn"
                    onClick={() => copyMessage(entry.text, i)}
                    aria-label={t('aiCopyReplyTitle')}
                    data-tip={t('aiCopyReplyTitle')}
                  >
                    {copiedIdx === i ? <IconCheck /> : <IconCopy />}
                  </button>
                  {isLast && !busy && runInstructionRef.current && (
                    <button className="ai-msg-tool-btn" onClick={retry} aria-label={t('aiRegenerateTitle')} data-tip={t('aiRegenerateTitle')}>
                      <IconRegenerate />
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {snapshots.length > 0 && (
        <div className="ai-versions">
          <div className="ai-versions-title">
            <IconClock />
            {t('aiSnapshotsTitle')}
          </div>
          {snapshots.map((s, i) => (
            <div key={i} className="ai-version-row">
              <span className="ai-version-label" data-tip={s.label}>
                <span className="ai-version-time">{s.time}</span>
                {s.label}
              </span>
              <button className="ai-version-rollback" disabled={busy} onClick={() => rollback(s)}>
                {t('aiRollback')}
              </button>
            </div>
          ))}
        </div>
      )}

      {lastEntry?.interrupted && !busy && (
        <div className="ai-composer">
          <div className="ai-continue-row">
            <button className="ai-continue-btn" onClick={continueRun}>
              {t('aiContinue')}
            </button>
          </div>
        </div>
      )}

      <div className="ai-composer">
        <AiComposer
          queueStrip={
            <AiQueueStrip
              items={msgQueue.queued}
              labels={AI_QUEUE_LABELS[lang]}
              onUpdate={msgQueue.update}
              onRemove={msgQueue.remove}
              onClear={msgQueue.clear}
              paused={msgQueue.paused}
              onTogglePause={msgQueue.togglePaused}
              onMove={msgQueue.move}
            />
          }
          onQueue={enqueueDraft}
          queuePlaceholder={AI_QUEUE_LABELS[lang].queuePlaceholder}
          value={prompt}
          busy={busy}
          placeholder={t('aiComposerPlaceholder')}
          hintIdle={t('aiHintIdle')}
          hintBusy={t('aiHintBusy')}
          sendLabel={t('aiSend')}
          stopLabel={t('aiStop')}
          iconOnly
          textareaRef={inputRef}
          onChange={setPrompt}
          onSend={() => send(prompt)}
          onStop={stop}
          footerStart={
            <>
              <ModelPickerButton
                settings={panelSettings}
                onPick={(selection) => {
                  void chamindModelBridge.setCurrentModel(selection).then(refreshPanelSettings)
                }}
                onOpenSettings={() => setModelSettingsOpen(true)}
              />
              {/* per-session token usage chip */}
              {sessionUsage && <AiUsageChip usage={sessionUsage} session lang={lang} />}
            </>
          }
        />
      </div>
      {modelSettingsOpen && (
        <Suspense fallback={null}>
          <ModelSettingsPage
            bridge={chamindModelBridge}
            lang={lang}
            onClose={() => {
              setModelSettingsOpen(false)
              void refreshPanelSettings()
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

/** Tool activity group (html/docs parity): auto-opens while tools run, auto-collapses into
 *  "Worked · N steps" when they finish; a manual toggle always wins */
function ToolChipList({ tools }: { tools: ToolActivity[] }): ReactElement {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [userOpen, setUserOpen] = useState<boolean | null>(null)

  const toggle = (j: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(j)) next.delete(j)
      else next.add(j)
      return next
    })
  }

  const anyRunning = tools.some((tool) => tool.running)
  const open = userOpen ?? anyRunning
  const label = anyRunning ? t('aiGroupWorking') : t('aiWorkedSteps', { n: tools.length })

  return (
    <div className="ai-work-group">
      <button
        type="button"
        className={`ai-work-group-summary${anyRunning ? ' running' : ''}`}
        aria-expanded={open}
        onClick={() => setUserOpen(!open)}
      >
        {anyRunning && !open && <span className="ai-tool-chip-spinner" aria-hidden />}
        <span className="ai-work-group-label">{label}</span>
        <span className={`ai-tool-chip-caret${open ? ' open' : ''}`} aria-hidden>
          ›
        </span>
      </button>
      <div className={`ai-work-group-body${open ? ' open' : ''}`}>
        <div className="ai-work-group-body-inner">
          {tools.map((tool, j) => {
            const hasOutput = !tool.running && !!tool.output
            const isOpen = expanded.has(j)
            const stepStatus = tool.running ? 'running' : tool.isError ? 'error' : 'done'
            return (
              <div key={j} className="ai-step-row">
                <span className={`ai-step-icon ${stepStatus}`} aria-hidden>
                  <StepIcon status={stepStatus} />
                </span>
                <div className="ai-step-content">
                  {hasOutput ? (
                    <button
                      type="button"
                      className="ai-step-title clickable"
                      data-tip={tool.name}
                      aria-expanded={isOpen}
                      onClick={() => toggle(j)}
                    >
                      {tool.summary}
                    </button>
                  ) : (
                    <span className="ai-step-title" data-tip={tool.name}>
                      {tool.summary}
                    </span>
                  )}
                  {hasOutput && isOpen && (
                    <div className="ai-step-detail">
                      <div className="ai-tool-output">
                        <div className="ai-tool-output-pre">{tool.output}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** Step-row status icons (timeline glyphs, unified with the other apps) */
function StepIcon({ status }: { status: 'running' | 'done' | 'error' }): ReactElement {
  const common = {
    viewBox: '0 0 24 24',
    width: 14,
    height: 14,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  if (status === 'running') {
    return (
      <svg {...common}>
        <path d="M6.5 3.5h11M6.5 20.5h11M8 3.5v3.2c0 2.6 4 4.2 4 5.3 0 1.1 4 2.7 4 5.3v3.2M16 3.5v3.2c0 2.6-4 4.2-4 5.3 0 1.1-4 2.7-4 5.3v3.2" />
      </svg>
    )
  }
  if (status === 'error') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.4 2.4 2.4 4.6-5" />
    </svg>
  )
}

const IconCopy = (): ReactElement => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
    <path
      d="M14.6113 5.34253C16.0608 5.3428 17.2363 6.518 17.2363 7.96753V15.5066C17.2361 16.956 16.0607 18.1313 14.6113 18.1316H7.07227C5.62267 18.1316 4.44751 16.9561 4.44727 15.5066V7.96753C4.44732 6.51783 5.62255 5.34253 7.07227 5.34253H14.6113ZM7.07227 6.59253C6.31291 6.59253 5.69732 7.20819 5.69727 7.96753V15.5066C5.69751 16.2658 6.31302 16.8816 7.07227 16.8816H14.6113C15.3703 16.8813 15.9861 16.2656 15.9863 15.5066V7.96753C15.9863 7.20835 15.3705 6.5928 14.6113 6.59253H7.07227ZM10.0176 2.8689C10.3626 2.86905 10.6426 3.14882 10.6426 3.4939C10.6425 3.83888 10.3626 4.11874 10.0176 4.1189H4.59961C3.84022 4.1189 3.22461 4.73451 3.22461 5.4939V11.324C3.22433 11.6689 2.94461 11.949 2.59961 11.949C2.25461 11.949 1.97489 11.6689 1.97461 11.324V5.4939C1.97461 4.04415 3.14987 2.8689 4.59961 2.8689H10.0176Z"
      fill="currentColor"
    />
  </svg>
)
const IconCheck = (): ReactElement => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <polyline points="20 6 9 17 4 12" />
  </svg>
)
const IconRegenerate = (): ReactElement => (
  <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M 12.68 6.65 a 4.86 4.86 0 0 0 -9 -1.08 M 3.32 9.35 a 4.86 4.86 0 0 0 9 1.08" />
    <path d="M 12.95 3.05 v 2.7 h -2.7 M 3.05 12.95 v -2.7 h 2.7" />
  </svg>
)
const IconClock = (): ReactElement => (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
    <circle cx="8" cy="8" r="6" />
    <path d="M8 4.8V8l2.2 1.6" />
  </svg>
)
const IconNewChat = (): ReactElement => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden>
    <path
      d="M13.5 7.2v-3A1.7 1.7 0 0 0 11.8 2.5H4.2a1.7 1.7 0 0 0-1.7 1.7v6.1a1.7 1.7 0 0 0 1.7 1.7h1.1v2l2.6-2h1.3"
      strokeLinejoin="round"
    />
    <path d="M12.2 9.4v4M10.2 11.4h4" />
  </svg>
)

// ── 多会话外壳（base html D1/D5/D9/D12/D13）──────────────────────────────────
// tab 行 = [会话…]；「+」与「🕘 历史」常驻 actions 槽；每会话一个 AiConversationBody 实例。
const isChatTab = (tab: AiActiveTab): tab is string => typeof tab === 'string'

export function AiPanel(props: {
  deps: ChamindAiDeps
  filePath: string | null
  preset?: AiPreset | null
  dockChrome?: DockChrome
}): ReactElement {
  const { filePath, dockChrome } = props
  const { t } = useI18n()
  const tempChatIdRef = useRef(`unsaved-${Date.now()}`)
  const conv = useAiConversations({ filePath: filePath ?? null, tempChatId: tempChatIdRef.current }, { persistKey: 'aichamind.aiTab' })
  const bodyHandlesRef = useRef(new Map<string, ChamindConversationHandle>())

  // 索引键换绑：未保存 → 已保存 / 重命名（chatId 不变）
  const prevFilePathRef = useRef(filePath ?? null)
  useEffect(() => {
    const prev = prevFilePathRef.current
    prevFilePathRef.current = filePath ?? null
    if (!filePath || prev === filePath) return
    conv.rebindIndex(prev ?? tempChatIdRef.current, filePath)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filePath])

  const [closeConfirmId, setCloseConfirmId] = useState<string | null>(null)
  // D13: 历史下拉浮层开关（空态引导的「从历史还原」也走它）
  const [historyOpen, setHistoryOpen] = useState(false)
  const closeConversation = async (chatId: string): Promise<void> => {
    const handle = bodyHandlesRef.current.get(chatId)
    if (handle) await handle.stop()
    conv.close(chatId)
  }
  const closeFlow = (chatId: string): void => {
    if (conv.runningIds.has(chatId)) {
      setCloseConfirmId(chatId)
      return
    }
    void closeConversation(chatId)
  }

  // 面板级入口（ribbon 预设）→ 目标会话体
  const targetChatId = (): string | null => {
    if (isChatTab(conv.activeTab) && conv.open.some((c) => c.chatId === conv.activeTab)) return conv.activeTab
    return conv.open[0]?.chatId ?? null
  }
  const pendingRef = useRef<{ text: string } | null>(null)
  useEffect(() => {
    const p = pendingRef.current
    if (!p) return
    const target = targetChatId()
    if (!target) {
      // the pool settled with zero open conversations: open one to deliver into
      if (conv.ready && conv.open.length === 0) conv.create()
      return
    }
    const handle = bodyHandlesRef.current.get(target)
    if (!handle) return
    pendingRef.current = null
    handle.assist(p.text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv.open.length, conv.activeTab, conv.ready])

  useEffect(() => {
    const preset = props.preset
    if (!preset) return
    const target = targetChatId()
    const handle = target ? bodyHandlesRef.current.get(target) : undefined
    // preset 无 autoRun 字段：沿用 html 语义（busy 落 composer，否则直接发送）
    if (handle) handle.assist(preset.displayText ?? preset.text)
    else {
      pendingRef.current = { text: preset.displayText ?? preset.text }
      conv.create()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.preset?.nonce])

  return (
    <aside className="copilot" style={{ width: '100%', position: 'relative' }}>
      <PanelTabs
        tabs={conv.open.map((c) => ({
          id: c.chatId,
          label: c.title || t('aiConvUntitled'),
          onClose: () => closeFlow(c.chatId),
          running: conv.runningIds.has(c.chatId),
        }))}
        activeId={conv.activeTab}
        onTabChange={conv.setActiveTab}
        actions={
          // 常驻两图标 [+][🕘]；🕘 历史对话下拉浮层
          <>
            <button className="ai-header-btn" onClick={() => conv.create()} data-tip={t('aiNewChat')} aria-label={t('aiNewChat')}>
              <IconNewChat />
            </button>
            <AiHistoryPopover
              open={historyOpen}
              onOpenChange={setHistoryOpen}
              items={conv.closed}
              tooltip={t('aiHistoryTooltip')}
              labels={{
                deleteOne: t('aiHistoryDelete'),
                deleteAll: t('aiHistoryDeleteAll'),
                empty: t('aiHistoryEmpty'),
                deleteOneConfirm: t('aiHistoryDeleteOneConfirm'),
                deleteAllConfirm: t('aiHistoryDeleteAllConfirm'),
                cancel: t('aiConvCancel'),
              }}
              onRestore={(chatId) => conv.restore(chatId)}
              // 单删/全删只作用于历史（未打开）会话，确认在浮层内完成（D3）
              onDelete={(chatId) => conv.removeClosed(chatId)}
              onDeleteAll={() => conv.removeAllClosed()}
            />
          </>
        }
        chromeActions={dockChrome?.buttons}
        dragProps={dockChrome?.dragProps}
      />
      {closeConfirmId !== null && (
        <AiTabConfirm
          title={t('aiConvCloseRunningTitle')}
          body={t('aiConvCloseRunningBody')}
          confirmLabel={t('aiConvStopClose')}
          cancelLabel={t('aiConvCancel')}
          onConfirm={() => {
            const id = closeConfirmId
            setCloseConfirmId(null)
            if (id !== null) void closeConversation(id)
          }}
          onCancel={() => setCloseConfirmId(null)}
        />
      )}
      {conv.open.map((c) => (
        <div
          key={c.chatId}
          style={c.chatId === conv.activeTab ? { display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 } : { display: 'none' }}
        >
          <AiConversationBody
            deps={props.deps}
            conversation={{
              chatId: c.chatId,
              projectId: conv.projectId,
              onRunningChange: (running) => conv.setRunning(c.chatId, running),
              onFirstMessage: (text) => conv.reportTitle(c.chatId, text),
              onTurnEnd: () => conv.touch(c.chatId),
              onRegister: (handle) => bodyHandlesRef.current.set(c.chatId, handle),
              onUnregister: () => bodyHandlesRef.current.delete(c.chatId),
            }}
          />
        </div>
      ))}
      {/* 关到零：空态引导；「从历史还原」走 🕘 浮层（D13） */}
      {conv.ready && conv.activeTab === 'empty' && (
        <AiConversationsEmpty
          labels={{
            title: t('aiConvEmptyTitle'),
            body: t('aiConvEmptyBody'),
            create: t('aiNewChat'),
            openHistory: t('aiConvOpenHistory'),
          }}
          onCreate={() => conv.create()}
          onOpenHistory={() => setHistoryOpen(true)}
        />
      )}
    </aside>
  )
}
