import { describe, expect, it } from 'vitest'
import { findSpatialNeighbor } from '../src/model/navigation'

// 中心放射：根在中，右支 A(300,0) 带子 A1(600,-40) A2(600,40)，左支 B(-300,0)
const boxes = [
  { id: 'root', x: 0, y: 0, w: 120, h: 50 },
  { id: 'A', x: 300, y: 0, w: 100, h: 40 },
  { id: 'A1', x: 600, y: -40, w: 90, h: 36 },
  { id: 'A2', x: 600, y: 40, w: 90, h: 36 },
  { id: 'B', x: -300, y: 0, w: 100, h: 40 },
  { id: 'B1', x: -600, y: 30, w: 90, h: 36 },
]

describe('findSpatialNeighbor', () => {
  it('right / left follow the horizontal axis', () => {
    expect(findSpatialNeighbor(boxes, 'root', 'right')?.id).toBe('A')
    expect(findSpatialNeighbor(boxes, 'root', 'left')?.id).toBe('B')
    expect(findSpatialNeighbor(boxes, 'A1', 'left')?.id).toBe('A')
    expect(findSpatialNeighbor(boxes, 'B', 'right')?.id).toBe('root')
  })

  it('up / down prefer the node stacked on the same column over a diagonal one', () => {
    // A1 正下方是 A2；B 在斜下方更远处
    expect(findSpatialNeighbor(boxes, 'A1', 'down')?.id).toBe('A2')
    expect(findSpatialNeighbor(boxes, 'A2', 'up')?.id).toBe('A1')
    // 从 A 往下：A2 在斜下方 40px，B1 在斜下方 30px 但横向错开 900px → A2 胜
    expect(findSpatialNeighbor(boxes, 'A', 'down')?.id).toBe('A2')
  })

  it('returns null at the edge of the map or for an unknown id', () => {
    expect(findSpatialNeighbor(boxes, 'A1', 'right')).toBeNull()
    expect(findSpatialNeighbor(boxes, 'B1', 'left')).toBeNull()
    expect(findSpatialNeighbor(boxes, 'nope', 'up')).toBeNull()
  })

  it('a node centred on the current one is not "in that direction"', () => {
    const stacked = [
      { id: 'x', x: 100, y: 100, w: 10, h: 10 },
      { id: 'y', x: 101, y: 100, w: 10, h: 10 },
    ]
    expect(findSpatialNeighbor(stacked, 'x', 'right')).toBeNull()
  })
})
