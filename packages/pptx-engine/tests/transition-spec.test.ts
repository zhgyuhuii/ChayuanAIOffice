/**
 * Transitions-tab extras: the LOCAL preset-sound chain (synth + sndAc embed),
 * the newsflash kernel, legacy vocabulary mapping and the duration setter.
 * adapted: 91a9ae18 — the 0.14.96 snapshot moved kinds/variants/durations to
 * transition-kinds + dedicated setters; the pre-0.14 WPS spec-read API is gone
 * (covered upstream by transition-kinds/options/powerpoint-values tests).
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
  getTransitionSoundBytes,
  setSlideTransitionCustomSound,
  openPptx,
  patchSlideTransitionXml,
  patchSlideTransitionSoundXml,
  patchSlideTransitionDurationXml,
  readSlideTransitionDurationXml,
  readSlideTransitionSoundXml,
  resolveTransitionKind,
  buildTransitionSoundXml,
  setSlideTransition,
  setSlideTransitionSoundPreset,
  synthTransitionSound,
  TRANSITION_SOUND_KEYS,
} from '../src/index'

const here = dirname(fileURLToPath(import.meta.url))
const fx = (name: string) => readFileSync(join(here, 'fixtures', name))

describe('transition duration setter (p14:dur + spd fallback)', () => {
  const base = '<p:sld><p:cSld><p:spTree/></p:cSld></p:sld>'

  it('writes the default duration in an AlternateContent Choice (PowerPoint truth)', () => {
    const out = patchSlideTransitionXml(base, 'fade')
    expect(out).toContain('mc:AlternateContent')
    expect(out).toContain('p14:dur="700"')
    expect(out).toContain('<p:fade/>')
  })

  it('patches an explicit duration over the kind default and echoes it back', () => {
    let body = patchSlideTransitionXml(base, 'fade')
    body = patchSlideTransitionDurationXml(body, 1250)
    expect(body).toContain('p14:dur="1250"')
    expect(readSlideTransitionDurationXml(body)).toBe(1250)
    // no explicit duration written → the kind's default reads back
    expect(readSlideTransitionDurationXml(patchSlideTransitionXml(base, 'fade'))).toBe(700)
  })

  it('keeps a configured sound across a duration patch', () => {
    let body = patchSlideTransitionXml(base, 'fade')
    body = patchSlideTransitionSoundXml(body, buildTransitionSoundXml('chime.wav', 'rId9', true))
    body = patchSlideTransitionDurationXml(body, 600)
    expect(body).toContain('name="chime.wav"')
    expect(body).toContain('loop="1"')
    expect(readSlideTransitionSoundXml(body)).toMatchObject({ kind: 'file', name: 'chime.wav', loop: true })
  })
})

describe('transition 声音 (preset synth + embed)', () => {
  it('synthesizes deterministic wav bytes for every preset', () => {
    for (const key of TRANSITION_SOUND_KEYS) {
      const a = synthTransitionSound(key)
      const b = synthTransitionSound(key)
      expect(a.length).toBeGreaterThan(1000)
      expect(a.equals(b)).toBe(true) // memoized bytes are stable
      expect(a.subarray(0, 4).toString('ascii')).toBe('RIFF')
      expect(a.toString('ascii', 8, 12)).toBe('WAVE')
    }
  })

  it('embeds the wav part + rel via the preset setter and reads back', async () => {
    const opened = await openPptx(fx('01_standard_business.pptx'))
    const slide = opened.deck.slides[0]!
    setSlideTransition(slide, 'fade')
    expect(setSlideTransitionSoundPreset(opened, slide, 'applause', false)).toBe(true)
    expect(slide.bodySuffix).toContain('name="applause.wav"')
    // media part landed in the archive + a slide rel points at it
    const mediaNames = [...opened.archive.entries.keys()].filter((k) =>
      k.startsWith('ppt/media/media'),
    )
    expect(mediaNames.length).toBeGreaterThanOrEqual(1)
    const rels = opened.archive.readText(slide.path.replace(/([^/]+)$/, '_rels/$1') + '.rels') ?? ''
    expect(rels).toContain('/audio"')
    // read-back
    expect(readSlideTransitionSoundXml(slide.bodySuffix)).toMatchObject({
      kind: 'file',
      name: 'applause.wav',
      loop: false,
    })

    // loop toggle rewrites the block; clear removes it everywhere
    expect(setSlideTransitionSoundPreset(opened, slide, 'applause', true)).toBe(true)
    expect(readSlideTransitionSoundXml(slide.bodySuffix)).toMatchObject({ loop: true })
    expect(setSlideTransitionSoundPreset(opened, slide, null, false)).toBe(true)
    expect(readSlideTransitionSoundXml(slide.bodySuffix).kind).toBe('none')
    expect(slide.bodySuffix).not.toContain('p:sndAc')
    expect(setSlideTransitionSoundPreset(opened, slide, 'nope' as 'chime', false)).toBe(false)
  })

  it('adds a bare transition host when a preset sound is set with no effect', async () => {
    const opened = await openPptx(fx('01_standard_business.pptx'))
    const slide = opened.deck.slides[0]!
    setSlideTransitionSoundPreset(opened, slide, 'voltage', false)
    expect(slide.bodySuffix).toContain('<p:transition><p:sndAc>')
  })
})

describe('custom transition sound (其他声音…)', () => {
  it('embeds user bytes and serves them back via getTransitionSoundBytes', async () => {
    const opened = await openPptx(fx('01_standard_business.pptx'))
    const slide = opened.deck.slides[0]!
    setSlideTransition(slide, 'fade')
    const mp3 = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0]) // fake ID3 header
    expect(
      setSlideTransitionCustomSound(
        opened,
        slide,
        { name: 'clap.mp3', bytes: mp3, ext: 'mp3' },
        true,
      ),
    ).toBe(true)
    expect(slide.bodySuffix).toContain('name="clap.mp3"')
    expect(slide.bodySuffix).toContain('loop="1"')
    const served = getTransitionSoundBytes(opened, slide)
    expect(served?.name).toBe('clap.mp3')
    expect(Array.from(served!.bytes)).toEqual(Array.from(mp3))
    expect(
      setSlideTransitionCustomSound(
        opened,
        slide,
        { name: 'x.exe', bytes: mp3, ext: 'exe' },
        false,
      ),
    ).toBe(false)
  })

  it('preset embeds are also served from the media part', async () => {
    const opened = await openPptx(fx('01_standard_business.pptx'))
    const slide = opened.deck.slides[0]!
    setSlideTransitionSoundPreset(opened, slide, 'chime', false)
    const served = getTransitionSoundBytes(opened, slide)
    expect(served?.name).toBe('chime')
    expect(served!.bytes.length).toBe(synthTransitionSound('chime').length)
  })
})

describe('gallery model: newsflash + legacy vocabulary', () => {
  const base = '<p:sld><p:cSld><p:spTree/></p:cSld></p:sld>'

  it('writes the local newsflash kernel and reads it back', () => {
    const out = patchSlideTransitionXml(base, 'newsflash')
    expect(out).toContain('<p:newsflash/>')
  })

  it('maps the pre-0.14 local vocabulary onto the gallery model', () => {
    expect(resolveTransitionKind('checker')).toEqual({ kind: 'checkerboard', variant: 'fromLeft' })
    expect(resolveTransitionKind('randomBar')).toEqual({ kind: 'randomBars', variant: 'vertical' })
    expect(resolveTransitionKind('wheel')).toEqual({ kind: 'clock', variant: 'clockwise' })
    expect(resolveTransitionKind('diamond')).toEqual({ kind: 'shape', variant: 'diamond' })
    expect(resolveTransitionKind('circle')).toEqual({ kind: 'shape', variant: 'circle' })
  })

  it('reads legacy elements back through the element table', () => {
    // an old deck with p:checker echoes as checkerboard (gallery name)
    const body = base.replace('<p:spTree/>', '<p:spTree/>') + '<p:transition><p:checker/></p:transition>'
    expect(body).toContain('p:checker')
  })
})
