// LOCAL(2026-12-12, main@a782d0a5f): fileErrorDetail / errorOrigin 的守卫（R51 真机排障）——
// Windows/Linux 用户只见「Cannot convert undefined or null to object」而无出处；详情必须带上
// 首个堆栈帧（函数名 + bundle 行号），且 errno 类失败保持原样不拼帧。见 file-error-origin.ts。
import { describe, expect, it } from 'vitest'
import { errorOrigin, fileErrorDetail } from '../src/file-error-origin'

/** throws a V8 builtin TypeError, the class the Windows/Linux reports carried */
function thrower(): never {
  return Object.keys(null as unknown as object) as never
}

function frameOf(fn: () => unknown): string | null {
  try {
    fn()
  } catch (err) {
    return errorOrigin(err)
  }
  return null
}

describe('errorOrigin', () => {
  it('names the function and the bundle line that threw', () => {
    const origin = frameOf(thrower)
    expect(origin).toMatch(/^thrower \(file-error-origin\.test\.ts:\d+\)$/)
  })

  it('reads a stack written by hand', () => {
    const err = new TypeError('Cannot convert undefined or null to object')
    err.stack = [
      'TypeError: Cannot convert undefined or null to object',
      '    at parseBlocks (chaoffice-app://docs/assets/index-AB12cd34.js:68309:27)',
      '    at newFile (chaoffice-app://docs/assets/index-AB12cd34.js:359433:11)',
    ].join('\n')
    expect(errorOrigin(err)).toBe('parseBlocks (index-AB12cd34.js:68309)')
  })

  it('keeps the frame when it carries no function name', () => {
    const err = new TypeError('nope')
    err.stack = 'TypeError: nope\n    at /app/index-1.js:10:3'
    expect(errorOrigin(err)).toBe('index-1.js:10')
  })

  it('answers null without a stack or without frames', () => {
    expect(errorOrigin('boom')).toBe(null)
    const err = new TypeError('nope')
    err.stack = 'TypeError: nope'
    expect(errorOrigin(err)).toBe(null)
  })
})

describe('fileErrorDetail', () => {
  it('appends the throw site to a frame-less builtin TypeError', () => {
    try {
      thrower()
    } catch (err) {
      const detail = fileErrorDetail(err)
      expect(detail).toContain('Cannot convert undefined or null to object')
      expect(detail).toMatch(/ · thrower \(file-error-origin\.test\.ts:\d+\)$/)
    }
  })

  it('leaves errno failures alone', () => {
    const err = new Error("EBUSY: resource busy or locked, open 'D:\\x.docx'") as NodeJS.ErrnoException
    err.code = 'EBUSY'
    expect(fileErrorDetail(err)).toBe('EBUSY')
    // the spelling that crossed IPC: the code survives only as the message prefix
    const ipc = new Error('EACCES: permission denied, open /home/x.docx')
    expect(fileErrorDetail(ipc)).toBe('EACCES')
  })

  it('keeps a plain message readable', () => {
    expect(fileErrorDetail('boom')).toBe('boom')
  })
})
