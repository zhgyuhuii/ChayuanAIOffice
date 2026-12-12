// LOCAL(2026-12-12, main@a782d0a5f): 打开/新建失败的详情带首个堆栈帧（R51 真机排障）——
// 用户在 Windows/Linux 上看到「Cannot convert undefined or null to object」却没有出处，
// 本机（mac）所有环境仿真都无法复现；把函数名与 bundle 行号并进失败文案，下一次报告即可定位。
// errno 类失败（EBUSY…）本就语义明确，不拼帧；上游若自带同用途助手可删本文件并回退两处调用点。
import { shortFileError } from './file-error'

/**
 * The first call frame of an Error's own stack, as `fnName (bundle.js:1234)`:
 * the throw site, not the message. The bundled builds keep function names, so
 * one frame pinpoints the failing call. null when the stack carries no frame.
 */
export function errorOrigin(error: unknown): string | null {
  const stack = error instanceof Error ? error.stack : undefined
  if (!stack) return null
  for (const line of stack.split('\n')) {
    // V8: "    at fnName (scheme://host/path/file.js:12:34)" or "    at file.js:12:34"
    const frame = /^\s+at\s+(?:(.+?)\s+\()?(.+?):(\d+):\d+\)?\s*$/.exec(line)
    if (!frame) continue
    const file = frame[2]?.split('/').pop()
    if (!file) continue
    const where = `${file}:${frame[3]}`
    return frame[1] ? `${frame[1]} (${where})` : where
  }
  return null
}

/**
 * `shortFileError` plus, for failures without an errno (the exotic TypeError
 * class whose message alone says nothing about where it came from), the throw
 * site: "Cannot convert undefined or null to object · parseBlocks
 * (index-xxx.js:68309)". An errno that crossed IPC survives only as the
 * message's prefix ("EACCES: …"), and that spelling already says enough.
 */
export function fileErrorDetail(error: unknown): string {
  const base = shortFileError(error)
  const message = error instanceof Error ? error.message : String(error ?? '')
  if (
    typeof (error as NodeJS.ErrnoException | null)?.code === 'string' ||
    /^(?:Error: )?(E[A-Z0-9]{2,}): /.test(message)
  )
    return base
  const origin = errorOrigin(error)
  return origin ? `${base} · ${origin}` : base
}
