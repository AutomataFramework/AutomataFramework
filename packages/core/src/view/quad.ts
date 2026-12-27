import type { Json } from '../lib/json.ts'

/** Selects how a surface is shaded. */
export type Shading = 'lit' | 'unlit' | 'raw'
/** Controls how a sprite faces the camera. */
export type Billboard = 'free' | 'y' | 'camera'

/** Configures the appearance of a textured quad. */
export type QuadOptions = {
  frame?: number
  /** Anchor across and down the picture, from 0 to 1. Both turns and flips keep it fixed. */
  pivot?: readonly [number, number]
  flipX?: boolean
  flipY?: boolean
  colour?: string
  alpha?: number
  pixelsPerUnit?: number
  filter?: 'nearest' | 'linear'
  /** Zero blends. A positive threshold makes surviving texels solid. */
  cutout?: number
  /** Lower values draw first. Ties keep call order. */
  order?: number
  shading?: Shading
  material?: string
  shader?: string
  params?: Readonly<Record<string, Json>>
  normalMap?: string
  castsShadow?: boolean
  owner?: number
}
