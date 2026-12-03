/** Pure editor registry helpers shared by the host and tests. */

// LOCAL(2026-12-03, main@3ac661d35): chaMind 第七编辑器注册（web 形态）
export type EditorKey = 'docs' | 'sheets' | 'slides' | 'pdf' | 'markdown' | 'html' | 'chamind'

export const EDITOR_KEYS: EditorKey[] = ['docs', 'sheets', 'slides', 'pdf', 'markdown', 'html', 'chamind']

/** Maps a file name to the editor that owns it; null = unsupported. */
export function editorForFile(name: string): EditorKey | null {
  const lower = name.toLowerCase()
  if (lower.endsWith('.docx')) return 'docs'
  if (lower.endsWith('.xlsx')) return 'sheets'
  if (lower.endsWith('.pptx')) return 'slides'
  if (lower.endsWith('.pdf')) return 'pdf'
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown'
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html'
  // LOCAL(2026-12-03, main@3ac661d35): .xmind → chamind
  if (lower.endsWith('.xmind')) return 'chamind'
  return null
}
