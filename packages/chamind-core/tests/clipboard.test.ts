import { describe, expect, it } from 'vitest'
import { parseOutlineClipboard, topicsToOutlineClipboard } from '../src/model/clipboard'
import { attachedOf, type XMindTopic } from '../src/index'

const title = (t: XMindTopic): string => t.title
const kids = (t: XMindTopic): string[] => attachedOf(t).map(title)

describe('parseOutlineClipboard', () => {
  it('tab indentation builds the tree; fresh ids are minted per paste', () => {
    const roots = parseOutlineClipboard('根\n\t子一\n\t\t孙\n\t子二\n根二')
    expect(roots.map(title)).toEqual(['根', '根二'])
    expect(kids(roots[0]!)).toEqual(['子一', '子二'])
    expect(kids(attachedOf(roots[0]!)[0]!)).toEqual(['孙'])
    const again = parseOutlineClipboard('根')
    expect(again[0]!.id).not.toBe(roots[0]!.id)
  })

  it('2-space and 4-space indentation both resolve (unit = smallest indent)', () => {
    const two = parseOutlineClipboard('A\n  B\n    C\n  D')
    expect(kids(two[0]!)).toEqual(['B', 'D'])
    expect(kids(attachedOf(two[0]!)[0]!)).toEqual(['C'])
    const four = parseOutlineClipboard('A\n    B\n        C')
    expect(kids(four[0]!)).toEqual(['B'])
    expect(kids(attachedOf(four[0]!)[0]!)).toEqual(['C'])
  })

  it('markdown bullets, ordered bullets and task boxes are understood', () => {
    const md = parseOutlineClipboard('- 计划\n  - [ ] 未做\n  - [x] 已做\n1. 第二项\n* 第三项')
    expect(md[0]!.title).toBe('计划')
    const plan = md[0]!
    expect(kids(plan)).toEqual(['未做', '已做'])
    expect(attachedOf(plan)[0]!.todo).toEqual({ enabled: true, checked: false })
    expect(attachedOf(plan)[1]!.todo).toEqual({ enabled: true, checked: true })
    expect(md.map(title)).toEqual(['计划', '第二项', '第三项'])
  })

  it('整段 Markdown 标题：标题级别即层级（1205/7.md G13）', () => {
    const md = parseOutlineClipboard('# 项目\n## 设计\n### 配色\n## 开发\n#### 联调\n# 交付')
    expect(md.map(title)).toEqual(['项目', '交付'])
    const project = md[0]!
    expect(kids(project)).toEqual(['设计', '开发'])
    expect(kids(attachedOf(project)[0]!)).toEqual(['配色'])
    // 四级标题接在三级下面：开发 →（无三级）→ 联调落到最近的一层
    expect(kids(attachedOf(project)[1]!)).toEqual(['联调'])
    // 缩进与标题级别叠加
    const mixed = parseOutlineClipboard('# 根\n  ## 子')
    expect(kids(mixed[0]!)).toEqual(['子'])
  })

  it('与列表混排、或只有一行 `#标签`：不算 Markdown 标题，井号原样保留', () => {
    const mixed = parseOutlineClipboard('# 不是大纲\n- 列表项')
    expect(mixed.map(title)).toEqual(['# 不是大纲', '列表项'])
    const tag = parseOutlineClipboard('#标签 文字')
    expect(tag[0]!.title).toBe('#标签 文字')
    // 只有井号没有内容的行不成立
    const bare = parseOutlineClipboard('#')
    expect(bare).toHaveLength(0)
  })

  it('a bullet wrapping a task box ("- [x] x") is unwrapped too', () => {
    const [topic] = parseOutlineClipboard('- [x] 完成')
    expect(topic!.title).toBe('完成')
    expect(topic!.todo).toEqual({ enabled: true, checked: true })
  })

  it('blank lines are skipped and CRLF / trailing spaces are tolerated', () => {
    const roots = parseOutlineClipboard('甲\r\n\r\n  乙   \r\n丙')
    expect(roots.map(title)).toEqual(['甲', '丙'])
    expect(kids(roots[0]!)).toEqual(['乙'])
  })

  it('first line indented: a shallower later line becomes a top-level topic', () => {
    const roots = parseOutlineClipboard('    深\n浅\n\t子')
    expect(roots.map(title)).toEqual(['深', '浅'])
    expect(kids(roots[1]!)).toEqual(['子'])
  })

  it('plain multi-line text pastes as sibling topics; empty clipboard yields nothing', () => {
    expect(parseOutlineClipboard('一\n二\n三').map(title)).toEqual(['一', '二', '三'])
    expect(parseOutlineClipboard('')).toEqual([])
    expect(parseOutlineClipboard('   \n\n')).toEqual([])
  })
})

describe('topicsToOutlineClipboard', () => {
  it('round-trips structure and task state through the tab outline', () => {
    const source = '项目\n\t阶段一\n\t\t[x] 需求\n\t\t[ ] 开发\n\t阶段二'
    const roots = parseOutlineClipboard(source)
    const text = topicsToOutlineClipboard(roots)
    expect(text).toBe('项目\n\t阶段一\n\t\t[x] 需求\n\t\t[ ] 开发\n\t阶段二')
    expect(topicsToOutlineClipboard(parseOutlineClipboard(text))).toEqual(text)
  })

  it('newlines inside a title are flattened and detached / summary children are not exported', () => {
    const topic: XMindTopic = {
      id: 'a',
      title: '多行\n标题',
      children: { attached: [{ id: 'b', title: '子' }], detached: [{ id: 'c', title: '自由' }], summary: [{ id: 'd', title: '概要' }] },
    }
    expect(topicsToOutlineClipboard([topic])).toBe('多行 标题\n\t子')
  })
})
