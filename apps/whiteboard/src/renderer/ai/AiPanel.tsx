// LOCAL(R52-restore): 白板对话栏回植 R51 形态——DockShell 承载（左右上下停靠+悬浮+拖拽+缩放），
// 面板头用 PanelTabs：多会话页签、新对话、历史浮层、布局/最大化/收起钮；会话模型走共享的
// useAiConversations（渲染层无 projectApi 桥时落纯内存态）。对话正文保持 R52 上游的
// ops 管线（buildBoardRequest/ids/applyReply 拒绝清单），文案全走 keyed 23 语。
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createIpcTransport, streamText } from '@chaoffice/agent-core'
import type { Lang } from '@chaoffice/i18n'
import {
  AiConversationsEmpty,
  AiHistoryPopover,
  AiModelPicker,
  AiTabConfirm,
  AiTypingIndicator,
  GensparkChat,
  GensparkComposer,
  GensparkEmptyState,
  GensparkLoginButton,
  GensparkRetryIcon,
  IconNewChat,
  PanelTabs,
  useAiConversations,
  useAiPanelPrefs,
  type AiActiveTab,
  type DockChrome,
} from '@chaoffice/ui'
import type { WhiteboardAiApi, WhiteboardApi } from '../../shared/api'
import { fitPicture } from './fit-picture'
import type { Board } from '../../shared/board'
import { Icon } from '../icons'
import { summarizeOps, type OpName, type RejectedOp, type RejectReason } from '../../ops'
import {
  BOARD_SYSTEM_PROMPT,
  PICTURE_PROMPT,
  buildBoardRequest,
  parseBoardReply,
  type BoardReply,
} from './board-assistant'
import type { StringKey } from '../i18n/locale'
import { translateFor } from '../i18n/locale'

interface Request {
  prompt: string
  user: string
  // the object each short id in `user` stands for
  ids: ReadonlyMap<string, string>
}

const OP_LABEL: Record<OpName, StringKey> = {
  add: 'aiOpAdd',
  update: 'aiOpEdit',
  move: 'aiOpMove',
  resize: 'aiOpResize',
  rotate: 'aiOpRotate',
  delete: 'aiOpDelete',
  connect: 'aiOpConnect',
  disconnect: 'aiOpDisconnect',
  lock: 'aiOpLock',
  unlock: 'aiOpUnlock',
  order: 'aiOpOrder',
  style: 'aiOpStyle',
  align: 'aiOpAlign',
  distribute: 'aiOpDistribute',
  group: 'aiOpGroup',
  ungroup: 'aiOpUngroup',
  layout: 'aiOpLayout',
}
const WHY: Record<RejectReason, StringKey> = {
  invalid: 'aiWhyInvalid',
  missing: 'aiWhyMissing',
  locked: 'aiWhyLocked',
  unsupported: 'aiWhyUnsupported',
  limit: 'aiWhyLimit',
}

interface FailedRequest extends Request {
  error: string
  needsLogin: boolean
}

interface Message {
  prompt: string
  reply: BoardReply
  ids: ReadonlyMap<string, string>
  inserted?: boolean
  rejected?: RejectedOp[]
}

/** one shared empty log: a fresh array each render would retrigger every effect reading it */
const NO_MESSAGES: readonly Message[] = []

const isChat = (tab: AiActiveTab): tab is string =>
  typeof tab === 'string' && tab !== 'assistant' && tab !== 'empty'

export function AiPanel({
  api,
  lang,
  hasModelSettings,
  board,
  selection,
  filePath,
  dockChrome,
  asked,
  generatePicture,
  onInsert,
}: {
  api: WhiteboardAiApi
  lang: Lang
  hasModelSettings: boolean
  board: Board
  selection: ReadonlySet<string>
  /** the board's file, when it has one: conversation history keys off it */
  filePath: string | null
  /** chrome handed out by DockShell: layout buttons go into the header, dragProps enable tear-off */
  dockChrome: DockChrome
  /** a request spoken to voice control: sent as it arrives, and its reply goes onto the board */
  asked?: { text: string; nonce: number }
  /** absent where no image can be generated: the assistant is then not told about pictures */
  generatePicture?: WhiteboardApi['generatePicture']
  onInsert(
    reply: BoardReply,
    ids: ReadonlyMap<string, string>,
  ): false | { applied: boolean; rejected: RejectedOp[] }
}) {
  const t = translateFor(lang)
  const tempChatId = useRef(`unsaved-whiteboard-${Date.now()}`)
  // no reloadKey on purpose: saving the board (path null → file) must not drop
  // the open conversations
  const conv = useAiConversations({ filePath, tempChatId: tempChatId.current })
  const activeId = isChat(conv.activeTab) ? conv.activeTab : null
  const activeRef = useRef<string | null>(activeId)
  activeRef.current = activeId
  // per-conversation transcripts (kept in memory; the store layer keeps none)
  const [logs, setLogs] = useState<Record<string, Message[]>>({})
  const log = (activeId && logs[activeId]) || NO_MESSAGES
  const [historyOpen, setHistoryOpen] = useState(false)
  const [closeConfirmId, setCloseConfirmId] = useState<string | null>(null)

  const modelBridge = useMemo(
    () => ({
      getSettings: api.getSettings,
      setSettings: api.setSettings,
      onSettingsChanged: api.onSettingsChanged,
      gskLoggedIn: async () => (await api.gskStatus()).loggedIn,
      openModelSettings: hasModelSettings ? api.openModelSettings : undefined,
    }),
    [api, hasModelSettings],
  )
  const [draft, setDraft] = useState('')
  const [scope, setScope] = useState<'auto' | 'board' | 'none'>('auto')
  const [waitingForLogin, setWaitingForLogin] = useState(false)
  /** the conversation a stream is running in; null = idle */
  const [busyChat, setBusyChat] = useState<string | null>(null)
  const busy = busyChat !== null
  const [receiving, setReceiving] = useState(false)
  const [pendingPrompt, setPendingPrompt] = useState('')
  const [error, setError] = useState('')
  const [failed, setFailed] = useState<Record<string, FailedRequest>>({})
  const run = useRef<AbortController | null>(null)
  const input = useRef<HTMLTextAreaElement | null>(null)
  const scroll = useRef<HTMLDivElement | null>(null)
  const selectionScope = selection.size > 0
  const sendScope = scope === 'auto' ? (selectionScope ? 'selection' : 'board') : scope
  const failedHere = activeId ? failed[activeId] : undefined
  const runningHere = busyChat !== null && busyChat === activeId

  const refreshStatus = useCallback(async () => {
    try {
      const result = await api.gskStatus()
      if (result.loggedIn) setWaitingForLogin(false)
      return result.loggedIn
    } catch {
      return undefined
    }
  }, [api])

  useEffect(() => {
    window.addEventListener('focus', refreshStatus)
    const unsubscribe = api.onSettingsChanged(() => void refreshStatus())
    return () => {
      unsubscribe()
      window.removeEventListener('focus', refreshStatus)
    }
  }, [api, refreshStatus])

  useEffect(() => {
    if (!waitingForLogin) return
    const poll = window.setInterval(() => void refreshStatus(), 1500)
    const timeout = window.setTimeout(() => setWaitingForLogin(false), 180000)
    return () => {
      window.clearInterval(poll)
      window.clearTimeout(timeout)
    }
  }, [waitingForLogin, refreshStatus])

  useEffect(
    () => () => {
      run.current?.abort()
      run.current = null
    },
    [],
  )
  useEffect(() => {
    if (activeId) input.current?.focus({ preventScroll: true })
  }, [activeId])
  useEffect(() => {
    // follow the newest message; an empty conversation must keep its guide unscrolled
    const body = scroll.current
    if (body && (log.length > 0 || pendingPrompt || failedHere)) body.scrollTop = body.scrollHeight
  }, [activeId, receiving, log, pendingPrompt, failedHere])

  async function login() {
    setError('')
    setWaitingForLogin(true)
    try {
      await api.gskLogin()
    } catch {
      setWaitingForLogin(false)
      setError(t('aiSignInFailed'))
    }
  }

  async function send(retry?: Request, spoken?: string) {
    const chatId = activeRef.current
    if (!chatId || run.current) return
    const prompt = retry?.prompt ?? (spoken ?? draft).trim().slice(0, 2000)
    if (!prompt) return
    const request = retry ?? {
      prompt,
      ...buildBoardRequest(board, selection, sendScope, prompt, log),
    }
    const controller = new AbortController()
    run.current = controller
    conv.setRunning(chatId, true)
    conv.reportTitle(chatId, prompt)
    if (!retry && spoken === undefined) setDraft('')
    setBusyChat(chatId)
    setPendingPrompt(prompt)
    setFailed((last) => {
      const next = { ...last }
      delete next[chatId]
      return next
    })
    setError('')
    setReceiving(false)
    const fail = (message: string, needsLogin = false) =>
      setFailed((last) => ({ ...last, [chatId]: { ...request, error: message, needsLogin } }))
    const signInMessage = t('aiSignedOut')
    try {
      const settings = await api.getSettings()
      if (controller.signal.aborted) return
      if (settings.provider === 'chaoffice' && (await refreshStatus()) === false) {
        if (!controller.signal.aborted) fail(signInMessage, true)
        return
      }
      if (controller.signal.aborted) return
      const transport = createIpcTransport({
        onStream: api.onStream,
        start: api.stream,
        cancel: (requestId) => void api.cancel(requestId).catch(() => {}),
        getSettings: () => settings,
        unknownErrorText: () => t('aiRequestFailed'),
        timeoutErrorText: () => t('aiTimeout'),
        creditsErrorText: () => t('aiCredits'),
      })
      const result = await streamText({
        transport,
        system: generatePicture ? `${BOARD_SYSTEM_PROMPT} ${PICTURE_PROMPT}` : BOARD_SYSTEM_PROMPT,
        user: request.user,
        signal: controller.signal,
        maxChars: 22000,
        extract: (text) => ({ text }),
        onProgress: () => setReceiving(true),
      })
      if (controller.signal.aborted) return
      if (result.status !== 'complete') {
        const stillSignedIn = settings.provider === 'chaoffice' ? await refreshStatus() : undefined
        if (controller.signal.aborted) return
        if (stillSignedIn === false) fail(signInMessage, true)
        else fail(result.error ?? t('aiIncomplete'))
        return
      }
      const reply = parseBoardReply(result.text)
      if (reply.picture && generatePicture) {
        // generation cannot be cancelled: Stop leaves it behind instead of waiting it out
        const stopped = new Promise<undefined>((resolve) =>
          controller.signal.addEventListener('abort', () => resolve(undefined), { once: true }),
        )
        const made = await Promise.race([
          generatePicture(reply.picture.prompt, reply.picture.aspect),
          stopped,
        ])
        if (!made || controller.signal.aborted) return
        if (!made.dataUrl) {
          fail(made.error || t('aiRequestFailed'))
          return
        }
        reply.image = await fitPicture(made.dataUrl)
        if (controller.signal.aborted) return
      }
      // nobody is at the panel to press Apply for a spoken request
      const outcome = spoken !== undefined && insert.current(reply, request.ids)
      setLogs((last) => ({
        ...last,
        [chatId]: [
          ...(last[chatId] ?? []),
          {
            prompt,
            reply,
            ids: request.ids,
            ...(outcome ? { inserted: outcome.applied, rejected: outcome.rejected } : {}),
          },
        ],
      }))
      conv.touch(chatId)
    } catch {
      if (!controller.signal.aborted) fail(t('aiUnreadable'))
    } finally {
      if (run.current === controller) {
        run.current = null
        setBusyChat(null)
        conv.setRunning(chatId, false)
        setPendingPrompt('')
        setReceiving(false)
        // an aborted first attempt gives the text back — but only to the tab it was typed in
        if (controller.signal.aborted && !retry && spoken === undefined && activeRef.current === chatId)
          setDraft((current) => current || prompt)
      }
    }
  }

  const insert = useRef(onInsert)
  insert.current = onInsert
  const sendSpoken = useRef(send)
  sendSpoken.current = send
  useEffect(() => {
    if (asked) void sendSpoken.current(undefined, asked.text)
  }, [asked])

  function startDraft(text: string, useBoard = false) {
    if (useBoard) setScope('auto')
    setDraft(text)
    input.current?.focus()
  }

  async function closeConversation(chatId: string) {
    if (busyChat === chatId) run.current?.abort()
    // the transcript stays in memory: restoring the chat from history brings it back
    conv.close(chatId)
  }

  const closeFlow = (chatId: string) => {
    if (conv.runningIds.has(chatId)) {
      setCloseConfirmId(chatId)
      return
    }
    void closeConversation(chatId)
  }

  const historyLabels = {
    deleteOne: t('aiHistoryDeleteOne'),
    deleteAll: t('aiHistoryDeleteAll'),
    empty: t('aiHistoryEmpty'),
    deleteOneConfirm: t('aiHistoryDeleteOneConfirm'),
    deleteAllConfirm: t('aiHistoryDeleteAllConfirm'),
    cancel: t('aiCancel'),
  }

  return (
    <aside className="copilot whiteboard-ai">
      <PanelTabs
        tabs={conv.open.map((conversation) => ({
          id: conversation.chatId,
          label: conversation.title || t('aiNewChat'),
          onClose: () => closeFlow(conversation.chatId),
          running: conv.runningIds.has(conversation.chatId),
        }))}
        activeId={conv.activeTab}
        onTabChange={conv.setActiveTab}
        actions={
          <>
            <button
              className="ai-header-btn"
              type="button"
              data-tip={t('aiNewChat')}
              aria-label={t('aiNewChat')}
              onClick={() => conv.create()}
            >
              <IconNewChat size={16} />
            </button>
            <AiHistoryPopover
              open={historyOpen}
              onOpenChange={setHistoryOpen}
              items={conv.closed}
              tooltip={t('aiHistory')}
              labels={historyLabels}
              onRestore={(chatId) => conv.restore(chatId)}
              onDelete={(chatId) => conv.removeClosed(chatId)}
              onDeleteAll={() => conv.removeAllClosed()}
            />          </>
        }
        chromeActions={dockChrome.buttons}
        dragProps={dockChrome.dragProps}
      />
      {closeConfirmId !== null && (
        <AiTabConfirm
          title={t('aiChatRunningTitle')}
          body={t('aiChatRunningBody')}
          confirmLabel={t('aiStopAndClose')}
          cancelLabel={t('aiCancel')}
          onConfirm={() => {
            const id = closeConfirmId
            setCloseConfirmId(null)
            if (id !== null) void closeConversation(id)
          }}
          onCancel={() => setCloseConfirmId(null)}
        />
      )}
      {activeId ? (
        <>
          <GensparkChat ref={scroll}>
            {log.length === 0 && !runningHere && !failedHere && (
              <GensparkEmptyState
                title={t('aiEmptyTitle')}
                body={
                  <>
                    {t('aiEmptyHintTopic')}
                    <br />
                    {t('aiEmptyHintHelp')}
                  </>
                }
                prompts={[
                  {
                    label: t('aiPromptBrainstorm'),
                    onSelect: () => startDraft(t('aiPromptBrainstormDraft')),
                  },
                  {
                    label: t('aiPromptFlowchart'),
                    onSelect: () => startDraft(t('aiPromptFlowchartDraft')),
                  },
                  {
                    label: t('aiPromptSwimlane'),
                    onSelect: () => startDraft(t('aiPromptSwimlaneDraft')),
                  },
                  {
                    label: t('aiPromptOrgChart'),
                    onSelect: () => startDraft(t('aiPromptOrgChartDraft')),
                  },
                  {
                    label: t('aiPromptSummarize'),
                    onSelect: () => startDraft(t('aiPromptSummarizeDraft'), true),
                  },
                  {
                    label: t('aiPromptGroup'),
                    onSelect: () => startDraft(t('aiPromptGroupDraft'), true),
                  },
                ]}
              />
            )}
            {log.map((item, index) => (
              <Fragment key={index}>
                <div className="ai-msg ai-msg-user" dir="auto">
                  {item.prompt}
                </div>
                <div className="ai-msg ai-msg-assistant">
                  {item.reply.answer && <div dir="auto">{item.reply.answer}</div>}
                  {item.reply.groups.map((group, groupIndex) => (
                    <div className="whiteboard-ai-group" key={groupIndex} dir="auto">
                      <strong>{group.title}</strong>
                      <ul>
                        {group.notes.map((note, noteIndex) => (
                          <li key={noteIndex}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {summarizeOps(item.reply.ops ?? []).length > 0 && (
                    <div className="whiteboard-ai-ops" dir="auto">
                      {summarizeOps(item.reply.ops ?? [])
                        .map(({ op, count }) => t(OP_LABEL[op], { n: count }))
                        .join(' · ')}
                    </div>
                  )}
                  {item.rejected && item.rejected.length > 0 && (
                    <div className="whiteboard-ai-rejected" role="status" dir="auto">
                      {t('aiOpsRejected', { n: item.rejected.length })}
                      <ul>
                        {[...new Set(item.rejected.map((entry) => entry.reason))].map((reason) => (
                          <li key={reason}>{t(WHY[reason])}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <button
                    className="whiteboard-ai-insert"
                    type="button"
                    disabled={item.inserted}
                    onClick={() => {
                      const outcome = onInsert(item.reply, item.ids)
                      if (outcome)
                        setLogs((last) => ({
                          ...last,
                          [activeId as string]: (last[activeId as string] ?? []).map((message, i) =>
                            i === index
                              ? {
                                  ...message,
                                  inserted: outcome.applied,
                                  rejected: outcome.rejected,
                                }
                              : message,
                          ),
                        }))
                    }}
                  >
                    <Icon name={item.inserted ? 'board' : 'add'} />
                    {item.reply.ops?.length
                      ? t(item.inserted ? 'aiApplied' : 'aiApply')
                      : t(item.inserted ? 'aiInserted' : 'aiInsert')}
                  </button>
                </div>
              </Fragment>
            ))}
            {runningHere && (
              <>
                <div className="ai-msg ai-msg-user" dir="auto">
                  {pendingPrompt}
                </div>
                <div className="ai-msg ai-msg-assistant" role="status">
                  <AiTypingIndicator label={receiving ? t('aiGenerating') : t('aiConnecting')} />
                </div>
              </>
            )}
            {failedHere && (
              <>
                <div className="ai-msg ai-msg-user" dir="auto">
                  {failedHere.prompt}
                </div>
                <div className="ai-msg ai-msg-assistant">
                  <div className="ai-msg-error" role="alert">
                    {failedHere.error}
                  </div>
                  {failedHere.needsLogin && (
                    <GensparkLoginButton disabled={waitingForLogin} onClick={() => void login()}>
                      {waitingForLogin ? t('aiWaitingSignIn') : t('aiSignIn')}
                    </GensparkLoginButton>
                  )}
                  <div className="ai-msg-toolbar">
                    <button
                      className="ai-msg-tool-btn"
                      type="button"
                      onClick={() => void send(failedHere)}
                      title={t('aiRetry')}
                      aria-label={t('aiRetry')}
                    >
                      <GensparkRetryIcon />
                    </button>
                  </div>
                </div>
              </>
            )}
            {error && (
              <div className="ai-msg ai-msg-assistant ai-msg-error" role="alert">
                {error}
              </div>
            )}
          </GensparkChat>
          <div className="ai-composer">
            <GensparkComposer
              value={draft}
              busy={busy}
              textareaRef={input}
              placeholder={t('aiPlaceholder')}
              ariaLabel={t('aiAsk')}
              hintIdle={t('aiHintIdle')}
              hintBusy={t('aiGenerating')}
              sendLabel={t('aiSend')}
              stopLabel={t('aiStop')}
              onChange={(text) => setDraft(text.slice(0, 2000))}
              onSend={() => void send()}
              onStop={() => run.current?.abort()}
              footerStart={
                <>
                  <AiModelPicker bridge={modelBridge} lang={lang} />
                  {/* the scope menu wears the model pill's look: same caret glyph, in the same place */}
                  <span className="whiteboard-ai-context-pill">
                    <select
                      className="whiteboard-ai-context"
                      aria-label={t('aiScopeLabel')}
                      value={scope === 'auto' && !selectionScope ? 'board' : scope}
                      disabled={busy}
                      onChange={(event) => setScope(event.target.value as typeof scope)}
                    >
                      {selectionScope && (
                        <option value="auto">{t('aiScopeSelection', { n: selection.size })}</option>
                      )}
                      <option value="board">{t('aiScopeBoard')}</option>
                      <option value="none">{t('aiScopeNone')}</option>
                    </select>
                    <svg
                      className="whiteboard-ai-context-caret"
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      aria-hidden
                    >
                      <path
                        d="M3 4.5 6 7.5l3-3"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </>
              }
            />
          </div>
        </>
      ) : (
        // closed down to zero tabs: the guide offers a fresh chat or a restore
        conv.ready && (
          <AiConversationsEmpty
            labels={{
              title: t('aiStartNew'),
              body: t('aiEmptyNoOpen'),
              create: t('aiNewChat'),
              openHistory: t('aiRestoreHistory'),
            }}
            onCreate={() => conv.create()}
            onOpenHistory={() => setHistoryOpen(true)}
          />
        )
      )}
    </aside>
  )
}
