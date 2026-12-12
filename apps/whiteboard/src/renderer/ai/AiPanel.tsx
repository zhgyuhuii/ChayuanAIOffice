// LOCAL(R51): 白板对话栏改走与文档/表格/导图等编辑器同构的布局——DockShell 承载
// （左右上下停靠 + 悬浮 + 拖拽 + 缩放），面板头用 PanelTabs：多会话页签、新对话、
// 历史浮层、布局/最大化/收起钮。会话模型走共享的 useAiConversations；白板渲染层
// 没有 projectApi 桥，hook 落在纯内存态（本次会话内完整可用），对话正文由本组件按
// 会话 id 内存保存。
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createIpcTransport, streamText } from '@chaoffice/agent-core'
import { normalizeLang } from '@chaoffice/i18n'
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
  type AiActiveTab,
  type DockChrome,
} from '@chaoffice/ui'
import type { WhiteboardAiApi } from '../../shared/api'
import type { Board } from '../../shared/board'
import { Icon } from '../icons'
import { makeT } from '../i18n'
import {
  BOARD_SYSTEM_PROMPT,
  buildBoardPrompt,
  parseBoardReply,
  type BoardReply,
} from './board-assistant'

interface Request {
  prompt: string
  user: string
}

interface FailedRequest extends Request {
  error: string
  needsLogin: boolean
}

interface Message {
  prompt: string
  reply: BoardReply
  inserted?: boolean
}

/** one shared empty log: a fresh array each render would retrigger every effect reading it */
const NO_MESSAGES: readonly Message[] = []

const isChat = (tab: AiActiveTab): tab is string =>
  typeof tab === 'string' && tab !== 'assistant' && tab !== 'empty'

export function AiPanel({
  api,
  language,
  hasModelSettings,
  board,
  selection,
  filePath,
  dockChrome,
  onInsert,
}: {
  api: WhiteboardAiApi
  language: string
  hasModelSettings: boolean
  board: Board
  selection: ReadonlySet<string>
  filePath: string | null
  /** chrome handed out by DockShell: layout buttons go into the header, dragProps enable tear-off */
  dockChrome: DockChrome
  onInsert(reply: BoardReply): boolean
}) {
  const lang = normalizeLang(language)
  // LOCAL(2026-12-12, main@58ba07ded): 界面文字 23 语——t() 按界面语言查 ../i18n 词表（上游为 zh/en 二选一）。
  // 上游若给 t 增加多语参数可撤回本行；t(en, cn) 签名不变期间保留。
  const t = makeT(language)
  const tempChatId = useRef(`unsaved-whiteboard-${Date.now()}`)
  // no reloadKey on purpose: saving the board (path null → file) must not drop
  // the open conversations
  const conv = useAiConversations({ filePath, tempChatId: tempChatId.current })
  const activeId = isChat(conv.activeTab) ? conv.activeTab : null
  const activeRef = useRef<string | null>(activeId)
  activeRef.current = activeId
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
  const sendScope = scope === 'auto' ? (selectionScope ? 'selection' : 'none') : scope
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
    // (a short bottom-docked panel would otherwise cut the guide's title off)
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
      setError(t('Could not open sign-in.', '无法打开登录窗口。'))
    }
  }

  async function send(retry?: Request) {
    const chatId = activeRef.current
    if (!chatId || run.current) return
    const prompt = retry?.prompt ?? draft.trim().slice(0, 2000)
    if (!prompt) return
    const request = retry ?? {
      prompt,
      user: buildBoardPrompt(board, selection, sendScope, prompt, log),
    }
    const controller = new AbortController()
    run.current = controller
    conv.setRunning(chatId, true)
    conv.reportTitle(chatId, prompt)
    if (!retry) setDraft('')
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
    const signInMessage = t(
      'You are signed out. Sign in below, then retry.',
      '未登录。请点击下方「登录」，完成登录后重试。',
    )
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
        unknownErrorText: () => t('AI could not complete the request.', 'AI 未能完成请求。'),
        timeoutErrorText: () => t('AI did not respond in time.', 'AI 响应超时。'),
        // LOCAL(2026-12-12, main@58ba07ded): 额度用尽文案与全产品统一——不说「充值」、不指向上游站点，
        // 改指 aidooo.com 购买页；上游同步若带回原句以本条为准（词条在 ../i18n 各语言表里）。
        creditsErrorText: () =>
          t(
            'Your AI quota has run out. Purchase on the buy page at aidooo.com, then try again — other features keep working.',
            'AI 额度已用完。可前往 aidooo.com 购买页购买后重试，其他功能不受影响。',
          ),
      })
      const result = await streamText({
        transport,
        system: BOARD_SYSTEM_PROMPT,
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
        else
          fail(
            result.error ??
              t(
                'The reply was incomplete. Try a smaller request.',
                '返回不完整，请试试范围更小的请求。',
              ),
          )
        return
      }
      const reply = parseBoardReply(result.text)
      setLogs((last) => ({ ...last, [chatId]: [...(last[chatId] ?? []), { prompt, reply }] }))
      conv.touch(chatId)
    } catch {
      if (!controller.signal.aborted)
        fail(t('Could not read the reply. Try again.', '无法读取回复，请重试。'))
    } finally {
      if (run.current === controller) {
        run.current = null
        setBusyChat(null)
        conv.setRunning(chatId, false)
        setPendingPrompt('')
        setReceiving(false)
        // an aborted first attempt gives the text back — but only to the tab it was typed in
        if (controller.signal.aborted && !retry && activeRef.current === chatId)
          setDraft((current) => current || prompt)
      }
    }
  }

  function startDraft(text: string, useBoard = false) {
    if (useBoard) setScope(selectionScope ? 'auto' : 'board')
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

  const markInserted = (index: number) => {
    const chatId = activeId
    if (!chatId) return
    setLogs((last) => ({
      ...last,
      [chatId]: (last[chatId] ?? []).map((message, i) =>
        i === index ? { ...message, inserted: true } : message,
      ),
    }))
  }

  const historyLabels = {
    deleteOne: t('Delete', '删除'),
    deleteAll: t('Delete all', '全部删除'),
    empty: t('No chat history yet', '暂无历史对话'),
    deleteOneConfirm: t(
      'Delete this chat from history? Its content cannot be recovered.',
      '删除这条历史对话？对话内容将不可恢复。',
    ),
    deleteAllConfirm: t(
      'Delete all chats in history? Open conversations are not affected. This cannot be undone.',
      '删除全部历史对话？打开中的对话不受影响，删除后不可恢复。',
    ),
    cancel: t('Cancel', '取消'),
  }

  return (
    <aside className="copilot whiteboard-ai">
      <PanelTabs
        tabs={conv.open.map((conversation) => ({
          id: conversation.chatId,
          label: conversation.title || t('New chat', '新对话'),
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
              data-tip={t('New chat', '新对话')}
              aria-label={t('New chat', '新对话')}
              onClick={() => conv.create()}
            >
              <IconNewChat size={16} />
            </button>
            <AiHistoryPopover
              open={historyOpen}
              onOpenChange={setHistoryOpen}
              items={conv.closed}
              tooltip={t('History', '历史对话')}
              labels={historyLabels}
              onRestore={(chatId) => conv.restore(chatId)}
              onDelete={(chatId) => conv.removeClosed(chatId)}
              onDeleteAll={() => conv.removeAllClosed()}
            />
          </>
        }
        chromeActions={dockChrome.buttons}
        dragProps={dockChrome.dragProps}
      />
      {closeConfirmId !== null && (
        <AiTabConfirm
          title={t('Chat in progress', '对话正在进行')}
          body={t(
            'Closing stops the current run. The unfinished reply is kept and marked as interrupted.',
            '关闭将停止该次运行，未完成的回复会标记为「已中断」并保留。',
          )}
          confirmLabel={t('Stop and close', '停止并关闭')}
          cancelLabel={t('Cancel', '取消')}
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
                title={t('Explore ideas with AI', '用 AI 梳理白板思路')}
                body={
                  <>
                    {t(
                      'Describe a topic, or select sticky notes.',
                      '描述一个主题，或选中需要整理的便签。',
                    )}
                    <br />
                    {t(
                      'AI can help you brainstorm and organize.',
                      'AI 可以帮你发散想法和整理白板。',
                    )}
                  </>
                }
                prompts={[
                  {
                    label: t('Brainstorm ideas', '头脑风暴'),
                    onSelect: () =>
                      startDraft(t('Brainstorm ideas for ', '帮我为以下主题发散创意：')),
                  },
                  {
                    label: t('Summarize the board', '总结白板内容'),
                    onSelect: () =>
                      startDraft(
                        t(
                          'Summarize the board content and suggest next steps.',
                          '总结白板内容，并给出下一步建议。',
                        ),
                        true,
                      ),
                  },
                  {
                    label: t('Group sticky notes by theme', '按主题归类便签'),
                    onSelect: () =>
                      startDraft(
                        t(
                          'Group the sticky notes into themes. Keep the original ideas.',
                          '把便签按主题归类，保留原始想法。',
                        ),
                        true,
                      ),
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
                  <button
                    className="whiteboard-ai-insert"
                    type="button"
                    disabled={item.inserted}
                    onClick={() => {
                      if (onInsert(item.reply)) markInserted(index)
                    }}
                  >
                    <Icon name={item.inserted ? 'board' : 'add'} />
                    {item.inserted ? t('Inserted', '已插入') : t('Insert into board', '插入白板')}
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
                  <AiTypingIndicator
                    label={receiving ? t('Generating', '生成中') : t('Connecting', '连接中')}
                  />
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
                      {waitingForLogin
                        ? t('Waiting for sign-in…', '等待登录…')
                        : t('Sign in', '登录')}
                    </GensparkLoginButton>
                  )}
                  <div className="ai-msg-toolbar">
                    <button
                      className="ai-msg-tool-btn"
                      type="button"
                      onClick={() => void send(failedHere)}
                      title={t('Retry', '重试')}
                      aria-label={t('Retry', '重试')}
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
              placeholder={t(
                'Describe what to create or ask a question',
                '描述白板创作要求，或直接提问',
              )}
              ariaLabel={t('Ask AI', '问问 AI')}
              hintIdle={t('Enter to send', '回车发送')}
              hintBusy={t('Generating', '生成中')}
              sendLabel={t('Send', '发送')}
              stopLabel={t('Stop', '停止')}
              onChange={(text) => setDraft(text.slice(0, 2000))}
              onSend={() => void send()}
              onStop={() => run.current?.abort()}
              footerStart={
                <>
                  <AiModelPicker bridge={modelBridge} lang={lang} />
                  <select
                    className="whiteboard-ai-context"
                    aria-label={t('Send text from', '发送文字范围')}
                    value={scope}
                    disabled={busy}
                    onChange={(event) => setScope(event.target.value as typeof scope)}
                  >
                    <option value="auto">
                      {selectionScope
                        ? t('Selection ({n})', '当前选区（{n}）', { n: selection.size })
                        : t('No selection', '未选择对象')}
                    </option>
                    <option value="board">{t('Entire board', '整个白板')}</option>
                    <option value="none">{t('No board content', '不发送白板内容')}</option>
                  </select>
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
              title: t('Start a new chat', '开始新的对话'),
              body: t(
                'No conversation is open. Start a new one, or restore one from history.',
                '当前没有打开的对话。新建一个，或从历史对话中还原。',
              ),
              create: t('New chat', '新对话'),
              openHistory: t('Restore from history', '去历史对话还原'),
            }}
            onCreate={() => conv.create()}
            onOpenHistory={() => setHistoryOpen(true)}
          />
        )
      )}
    </aside>
  )
}
