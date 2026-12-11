import React from 'react'
import { AiComposer } from './AiComposer'
import sendEnterOn from './assets/send-enter-on.png'
import sendEnterOff from './assets/send-enter-off.png'
import sendStop from './assets/send-stop.png'

export function GensparkPanel({
  title,
  actions,
  leading,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<'aside'>, 'title'> & {
  title: string
  actions?: React.ReactNode
  leading?: React.ReactNode
}) {
  return (
    <aside {...props} className={`ai-panel${className ? ` ${className}` : ''}`}>
      {leading}
      <div className="ai-panel-header">
        <span className="ai-panel-title">
          <GensparkMark size={22} />
          {title}
        </span>
        <div className="ai-panel-header-actions">{actions}</div>
      </div>
      {children}
    </aside>
  )
}

export function GensparkChat(props: Omit<React.ComponentProps<'div'>, 'className'>) {
  return <div {...props} className="ai-chat" />
}

export function GensparkEmptyState({
  title,
  body,
  prompts,
}: {
  title: string
  body: React.ReactNode
  prompts: readonly { label: string; onSelect(): void }[]
}) {
  return (
    <div className="ai-chat-empty">
      <div className="ai-chat-empty-title">{title}</div>
      <div className="ai-chat-empty-body">{body}</div>
      <div className="ai-starter-list">
        {prompts.map(({ label, onSelect }) => (
          <button key={label} type="button" className="ai-starter" onClick={onSelect}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function GensparkComposer(
  props: Omit<
    React.ComponentProps<typeof AiComposer>,
    'iconOnly' | 'sendIconEnabled' | 'sendIconDisabled' | 'stopIcon'
  >,
) {
  return (
    <AiComposer
      {...props}
      iconOnly
      sendIconEnabled={<img src={sendEnterOn} alt="" aria-hidden />}
      sendIconDisabled={<img src={sendEnterOff} alt="" aria-hidden />}
      stopIcon={<img src={sendStop} alt="" aria-hidden />}
    />
  )
}

export function GensparkLoginButton(
  props: Omit<React.ComponentProps<'button'>, 'className' | 'type'>,
) {
  return <button {...props} type="button" className="ai-login-btn" />
}

export function GensparkRetryIcon() {
  return (
    <svg
      style={{ width: 18, height: 18 }}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3.68881 9.85339C4.1791 8.0054 5.28205 6.30704 6.9459 5.09101C10.8046 2.27085 16.2188 3.11279 19.0389 6.97147C19.7242 7.90904 20.1932 8.93842 20.4553 10.0001" />
      <path d="M2.00452 8.46411L2.87229 10.7059C2.96814 10.9535 3.24658 11.0765 3.4942 10.9807L5.73594 10.1129" />
      <path d="M20.3308 14.4908C19.8405 16.3388 18.7376 18.0372 17.0738 19.2532C13.215 22.0734 7.80083 21.2314 4.98071 17.3728C4.22167 16.3342 3.72792 15.183 3.48686 13.9999" />
      <path d="M22.0151 15.8801L21.1474 13.6384C21.0515 13.3908 20.7731 13.2677 20.5255 13.3636L18.2837 14.2314" />
    </svg>
  )
}

// LOCAL brand mark: 察元 sparkle — replaces the upstream logo (name kept to
// avoid churn at the call sites; the visual is ours, not upstream's).
export function GensparkMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="1" y="1" width="22" height="22" rx="6" fill="currentColor" opacity="0.14" />
      <path
        d="M12 4.5l1.9 5.1 5.1 1.9-5.1 1.9L12 18.5l-1.9-5.1L5 11.5l5.1-1.9L12 4.5z"
        fill="currentColor"
      />
    </svg>
  )
}

export function IconSidebarCollapse({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      aria-hidden
    >
      <rect x="1.5" y="2.5" width="13" height="11" rx="1" />
      <path d="M5.5 2.5v11" />
      <path d="M12.5 8H8.1M9.8 5.9 7.7 8l2.1 2.1" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

export function IconNewChat({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={((size >= 20 ? 1.5 : size >= 13 ? 1.25 : 1.1) * 16) / size}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path
        d="M 12.68 7.32 v -2.55 A 1.44 1.44 0 0 0 11.23 3.33 H 4.77 a 1.44 1.44 0 0 0 -1.44 1.44 v 5.19 a 1.44 1.44 0 0 0 1.44 1.44 h 0.94 v 1.7 l 2.21 -1.7 h 1.11"
        strokeLinejoin="round"
      />
      <path d="M 11.57 9.19 v 3.4 M 9.87 10.89 h 3.4" />
    </svg>
  )
}
