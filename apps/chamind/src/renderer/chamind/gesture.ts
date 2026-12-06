// src/renderer/chamind/gesture.ts
// 画布手势的跨层共享态（1205/4-6.md）。
// 「Space 轻点 = 编辑、按住拖 = 平移」要同时被画布（drag-canvas 的启用过滤器）和
// 画布的 keyup 判定读到；放模块级单例，避免把瞬时手势塞进 React 状态引发整图重绘。

export const gesture = {
  /** Space 正被按住（焦点不在输入框时才置位） */
  spaceHeld: false,
}

/** 事件目标是文本输入控件：这些地方 Space / 方向键归输入框自己 */
export function isEditableTarget(target: EventTarget | null): boolean {
  return Boolean((target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable="true"]'))
}
