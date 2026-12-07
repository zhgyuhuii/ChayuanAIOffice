import { describe, expect, it } from 'vitest'
import { formatJsonSource } from '../src/renderer/source/format'

describe('formatJsonSource', () => {
  it('pretty-prints with two-space indent and no trailing newline of its own', () => {
    const result = formatJsonSource('{"a":1,"b":[2,3]}')
    expect(result).toEqual({
      ok: true,
      text: '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}',
      unchanged: false,
    })
  })

  it('reports unchanged when the buffer is already formatted', () => {
    const formatted = '{\n  "a": 1\n}'
    expect(formatJsonSource(formatted)).toEqual({ ok: true, text: formatted, unchanged: true })
  })

  it('survives an empty object and deep nesting', () => {
    // '{}' formats to itself: unchanged is the honest flag
    expect(formatJsonSource('{}')).toEqual({ ok: true, text: '{}', unchanged: true })
    const deep = formatJsonSource('{"a":{"b":{"c":[1,{"d":null}]}}}')
    expect(deep.ok && JSON.parse(deep.text)).toEqual({ a: { b: { c: [1, { d: null }] } } })
  })

  it('reports the parser message for invalid JSON', () => {
    const result = formatJsonSource('{"a": 1,,}')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0)
  })

  it('round-trips value identity through a format (nothing but whitespace moves)', () => {
    const raw = '{"n":1.5,"s":"x\\ny","t":true,"z":null,"arr":[{"k":"v"}]}'
    const result = formatJsonSource(raw)
    expect(result.ok && JSON.parse(result.text)).toEqual(JSON.parse(raw))
  })
})
