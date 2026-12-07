import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import { launchShell, closeAndSaveVideo, waitForPageWithUrl } from './helpers'

/**
 * A `.txt` / `.json` file has no document model behind it, so the shell route
 * used to refuse it: the open dialog and the Home list both offered the file,
 * and picking it fell through to the unsupported-file notice. These tests
 * cover the ways in, and pin the byte-level round-trip the source editor
 * promises on the way back out.
 *
 * 2026-12-07: the route gained a source-text fallback — code/config files and
 * files with no extension open here too, and a binary payload keeps the
 * unsupported notice. The three entry paths are argv (Windows Open With),
 * the macOS open-file event (Finder), and the route decision itself.
 */

/** BOM + CRLF + no trailing newline: the three things a naive writer normalises. */
const BOM = '\uFEFF'
const ORIGINAL_TEXT = `${BOM}first line\r\nsecond line`
test.describe('source text files', () => {
  test('a .txt picked on Home opens as source and saves back byte-identical', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'chaoffice-txt-home-'))
    const txtPath = join(dir, 'notes.txt')
    await writeFile(txtPath, Buffer.from(ORIGINAL_TEXT, 'utf8'))

    // a watch folder is what puts the file on Home in the first place
    const launched = await launchShell({
      onboardingSeen: true,
      settings: { defaultSaveDir: dir },
      videoDir: 'txt-open-from-home',
    })
    const { app, page } = launched
    try {
      // the files pane (and its folder tree) starts collapsed since the
      // rightCollapsed default flipped — open it; the seeded root auto-expands
      // and a tree file row opens the file directly (the old recents leg is
      // gone)
      await page.getByRole('button', { name: 'Toggle file pane' }).click()
      const tree = page.locator('.folder-panel .tree')
      const rootRow = tree.locator('.tree-row').first()
      await expect(rootRow).toContainText(dir.split('/').pop()!)

      const row = tree.locator('.tree-name', { hasText: 'notes.txt' }).first()
      await expect(row).toBeVisible()
      await row.click()

      // the source surface, not the block editor: a .txt has no blocks to edit
      const editorPage = await waitForPageWithUrl(app, '://markdown/')
      await expect(editorPage.locator('.source-editor')).toBeVisible()
      await expect(editorPage.locator('.source-editor .cm-content')).toContainText('first line')
      await expect(editorPage.locator('.source-editor .cm-content')).toContainText('second line')
      await expect(editorPage.locator('.doc-editor')).toHaveCount(0)

      // save without editing: the file must come back exactly as it went in
      await editorPage.locator('.source-editor .cm-content').click()
      await editorPage.keyboard.press('ControlOrMeta+s')
      await expect(editorPage.locator('.status-save')).toHaveText(/Saved/)

      expect(await readFile(txtPath)).toEqual(Buffer.from(ORIGINAL_TEXT, 'utf8'))
    } finally {
      await closeAndSaveVideo(launched, 'txt-open-from-home')
    }
  })

  test('editing a BOM + CRLF .txt keeps the BOM, the CRLF and the missing trailing newline', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'chaoffice-txt-roundtrip-'))
    const txtPath = join(dir, 'notes.txt')
    await writeFile(txtPath, Buffer.from(ORIGINAL_TEXT, 'utf8'))

    const launched = await launchShell({
      onboardingSeen: true,
      videoDir: 'txt-roundtrip',
      openFile: txtPath,
    })
    const { app } = launched
    try {
      const editorPage = await waitForPageWithUrl(app, '://markdown/')
      const content = editorPage.locator('.source-editor .cm-content')
      await expect(content).toBeVisible()
      await expect(content).toContainText('first line')
      await expect(content).toContainText('second line')

      await content.click()
      await editorPage.keyboard.press('ControlOrMeta+End')
      await editorPage.keyboard.type('!')
      await editorPage.keyboard.press('ControlOrMeta+s')
      await expect(editorPage.locator('.status-save')).toHaveText(/Saved/)

      // one character appended, and nothing else touched: same BOM, same CRLF,
      // and still no trailing newline (a writer that "helpfully" added one would
      // show up here as an extra byte)
      const expected = `${BOM}first line\r\nsecond line!`
      expect(await readFile(txtPath)).toEqual(Buffer.from(expected, 'utf8'))
    } finally {
      await closeAndSaveVideo(launched, 'txt-roundtrip')
    }
  })

  test('a .java handed over as argv (Windows Open With) opens as source', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'chaoffice-java-'))
    const javaPath = join(dir, 'Main.java')
    await writeFile(javaPath, 'public class Main {\n    public static void main(String[] args) {}\n}\n')

    const launched = await launchShell({
      onboardingSeen: true,
      videoDir: 'java-open-with',
      openFile: javaPath,
    })
    const { app } = launched
    try {
      const editorPage = await waitForPageWithUrl(app, '://markdown/')
      await expect(editorPage.locator('.source-editor .cm-content')).toContainText('public class Main')
    } finally {
      await closeAndSaveVideo(launched, 'java-open-with')
    }
  })

  test('an extension-less file from the Finder open-file event opens as source', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'chaoffice-noext-'))
    const noExtPath = join(dir, 'Dockerfile')
    await writeFile(noExtPath, 'FROM node:22\nRUN make /app\n')

    const launched = await launchShell({ onboardingSeen: true, videoDir: 'noext-open-file' })
    const { app } = launched
    try {
      // Finder does not put the path in argv: it arrives as the odoc open-file
      // event, so replay exactly that event with the extension-less path
      await app.evaluate(({ app: electronApp }, filePath) => {
        electronApp.emit('open-file', { preventDefault() {} }, filePath)
      }, noExtPath)

      const editorPage = await waitForPageWithUrl(app, '://markdown/')
      await expect(editorPage.locator('.source-editor .cm-content')).toContainText('FROM node:22')
    } finally {
      await closeAndSaveVideo(launched, 'noext-open-file')
    }
  })

  test('a binary file from the open-file event keeps the unsupported notice', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'chaoffice-bin-'))
    const binPath = join(dir, 'image.png')
    // PNG signature + a NUL byte inside the sniff window
    await writeFile(binPath, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x00, 1, 2, 3]))

    const launched = await launchShell({ onboardingSeen: true, videoDir: 'bin-open-file' })
    const { app } = launched
    try {
      // the route answers a binary with a native message box — stub it so the
      // run stays unattended, then replay the Finder event
      await app.evaluate(({ dialog }) => {
        ;(dialog as unknown as { showMessageBox: unknown }).showMessageBox = (async () => ({
          response: 1,
          checkboxChecked: false,
        })) as typeof dialog.showMessageBox
      })
      await app.evaluate(({ app: electronApp }, filePath) => {
        electronApp.emit('open-file', { preventDefault() {} }, filePath)
      }, binPath)
      await new Promise((r) => setTimeout(r, 1500))

      // no editor page may exist for the binary
      const markdownPages = app.windows().filter((p) => p.url().includes('://markdown/'))
      expect(markdownPages).toHaveLength(0)
    } finally {
      await closeAndSaveVideo(launched, 'bin-open-file')
    }
  })
})
