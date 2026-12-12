import { z } from 'zod'

export const BOARD_EXTENSION = 'whiteboard'
export const MAX_BOARD_BYTES = 32 * 1024 * 1024
const coordinate = z.number().min(-1e7).max(1e7)
const size = z.number().positive().max(1e7)
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const point = z.object({ x: coordinate, y: coordinate })
const shapeBase = {
  id: z.string().min(1).max(100),
  x: coordinate,
  y: coordinate,
  width: size,
  height: size,
  color,
}
const shape = z.discriminatedUnion('type', [
  z.object({
    ...shapeBase,
    type: z.enum(['note', 'text', 'rectangle', 'ellipse', 'diamond', 'frame', 'comment']),
    text: z.string().max(20000).default(''),
  }),
  z.object({
    ...shapeBase,
    type: z.enum(['pen', 'arrow']),
    points: z.array(point).min(2).max(12000),
  }),
  // LOCAL(R51): 公式对象——LaTeX 源码即文档（渲染结果不落盘，打开时重新排版）
  z.object({
    ...shapeBase,
    type: z.literal('formula'),
    latex: z.string().max(4000),
  }),
  z.object({
    ...shapeBase,
    type: z.literal('image'),
    src: z
      .string()
      .max(12_000_000)
      .regex(/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/),
  }),
])

export const boardSchema = z.object({
  format: z.literal('chaoffice-whiteboard'),
  version: z.literal(1),
  title: z.string().max(200),
  shapes: z
    .array(shape)
    .max(5000)
    .refine(
      (shapes) => new Set(shapes.map((item) => item.id)).size === shapes.length,
      'Duplicate object IDs',
    ),
})

export type Board = z.infer<typeof boardSchema>
export type Shape = z.infer<typeof shape>
export type Point = z.infer<typeof point>
export type TextShape = Extract<Shape, { text: string }>
export type FormulaShape = Extract<Shape, { type: 'formula' }>

export function blankBoard(title: string): Board {
  return { format: 'chaoffice-whiteboard', version: 1, title, shapes: [] }
}

export function encodeBoard(board: unknown): string {
  const json = JSON.stringify(boardSchema.parse(board))
  if (json.length > MAX_BOARD_BYTES || new TextEncoder().encode(json).length > MAX_BOARD_BYTES) {
    throw new Error('The whiteboard is too large to save.')
  }
  return json
}
