/** Pretty-print a JSON source buffer. A pure function so the failure mode is
 *  unit-testable: the editor handle only wraps this with a transaction. */

export type FormatResult =
  | { ok: true; text: string; unchanged: boolean }
  | { ok: false; error: string }

export function formatJsonSource(text: string): FormatResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
  // no trailing newline of our own: the save path restores whatever the file's
  // own convention was (envelope.trailingNewline), so adding one here would be
  // silently stripped on save and would paint a phantom last line in the pane
  const formatted = JSON.stringify(parsed, null, 2)
  return { ok: true, text: formatted, unchanged: formatted === text }
}
