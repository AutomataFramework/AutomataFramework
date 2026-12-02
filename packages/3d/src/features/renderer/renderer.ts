import { type Context, context } from '@automataframework/core'
import { Application, Container, Geometry, GlProgram, GpuProgram, Mesh, Shader, State, UniformGroup } from 'pixi.js'
import { type Mat4, identity, multiply, perspective, viewOf } from '../../lib/matrix.ts'
import { glFragment, glVertex, wgsl } from './shader.ts'

/** A shape's corners, ready for the graphics card: 3 numbers a corner for each list, and the triangles. */
export type Shape = { positions: Float32Array; normals: Float32Array; colors: Float32Array; indices: Uint32Array }

/** One drawn thing: a mesh kept from frame to frame (Object Pool), with what it was last drawn with. */
export type Piece = {
  mesh: Mesh<Geometry, Shader>
  uniforms: UniformGroup
  /** What the model matrix was made from, as text, so it is rebuilt only when that changes (Dirty Flag). */
  made: string
  shape: Shape
}

type Live = {
  app: Application
  width: number
  height: number
  name: 'webgpu' | 'webgl'
  scene: UniformGroup
  program: { gl: GlProgram; gpu: GpuProgram }
  root: Container
  pool: Piece[]
  used: number
  top: number
  geometries: Map<Shape, Geometry>
  view: Mat4
  /** The camera's shot as text, so the view is worked out only when the shot changes. */
  shot: string
  /** The level pieces the camera cuts away this frame, drawn dithered. */
  cut: Set<string>
  /** How see-through the player is drawn, from 0 (solid) to 1, when the camera is right behind them. */
  seeThrough: number
  /** The glTF models the stage loaded, by their path. */
  models: Map<string, Shape>
}

// Each running game has its own renderer, kept in its context, so two games on one page draw apart.
const key = Symbol('3d renderer')

export const live = (): Live => {
  const own = context().parts.get(key) as Live | undefined
  if (!own) throw new Error('Drawing has not started. Games start it with run3d(game) or startGame(game, { stage }).')
  return own
}

/** Starts PixiJS on `canvas` with a depth buffer, WebGPU first and WebGL where the browser has no WebGPU. */
export async function startRenderer(
  options: { canvas: HTMLCanvasElement; width: number; height: number; background?: string },
  own: Context = context(),
): Promise<void> {
  const app = new Application()
  await app.init({
    canvas: options.canvas,
    width: options.width,
    height: options.height,
    background: options.background ?? '#9fc4d8',
    resolution: 1,
    antialias: true,
    autoStart: false,
    preference: 'webgpu',
    depth: true,
  })
  const root = new Container()
  app.stage.addChild(root)
  const scene = new UniformGroup({
    uViewProjection: { value: identity(), type: 'mat4x4<f32>' },
    uSun: { value: new Float32Array([0.42, 0.82, 0.38]), type: 'vec3<f32>' },
    uAmbient: { value: 0.38, type: 'f32' },
  })
  own.parts.set(key, {
    app,
    width: options.width,
    height: options.height,
    name: app.renderer.name === 'webgpu' ? 'webgpu' : 'webgl',
    scene,
    program: {
      gl: GlProgram.from({ vertex: glVertex, fragment: glFragment, name: 'automata-3d' }),
      gpu: GpuProgram.from({
        vertex: { source: wgsl, entryPoint: 'mainVertex' },
        fragment: { source: wgsl, entryPoint: 'mainFragment' },
        name: 'automata-3d',
      }),
    },
    root,
    pool: [],
    used: 0,
    top: 0,
    geometries: new Map(),
    view: identity(),
    shot: '',
    cut: new Set(),
    seeThrough: 0,
    models: new Map(),
  })
}

/** `webgpu` or `webgl`: which renderer this game draws with. */
export const rendererName = (): 'webgpu' | 'webgl' => live().name

/** The game's size in its own pixels, from `automata.json`. */
export const screenSize = (): [number, number] => [live().width, live().height]

/** Draws finer on a dense screen: real pixels for each of the game's own, from 1 to 2 in quarter steps. */
export function setResolution(wanted: number): void {
  const l = live()
  const resolution = Math.min(2, Math.max(1, Math.round(wanted * 4) / 4))
  if (l.app.renderer.resolution !== resolution) l.app.renderer.resize(l.width, l.height, resolution)
}

/** Points the view at a shot: where the camera is, how it is turned, and its lens. */
export function setShot(shot: { position: ArrayLike<number>; quaternion: ArrayLike<number>; fov: number }): void {
  const l = live()
  const [px = 0, py = 0, pz = 0] = Array.from(shot.position)
  const [qx = 0, qy = 0, qz = 0, qw = 1] = Array.from(shot.quaternion)
  const text = [px, py, pz, qx, qy, qz, qw, shot.fov].join(',')
  if (text === l.shot) return
  l.shot = text
  const view = viewOf(identity(), [px, py, pz], [qx, qy, qz, qw])
  const lens = perspective(identity(), shot.fov, l.width / l.height, 0.1, 400, l.name === 'webgpu')
  multiply(l.view, lens, view)
  const uniforms = l.scene.uniforms as { uViewProjection: Mat4 }
  uniforms.uViewProjection.set(l.view)
  l.scene.update()
}

/** The view and lens together, for working out where a point shows on the screen. */
export const viewProjection = (): Mat4 => live().view

function geometryOf(l: Live, shape: Shape): Geometry {
  let geometry = l.geometries.get(shape)
  if (!geometry) {
    geometry = new Geometry({
      attributes: {
        aPosition: { buffer: shape.positions, format: 'float32x3' },
        aNormal: { buffer: shape.normals, format: 'float32x3' },
        aColor: { buffer: shape.colors, format: 'float32x3' },
      },
      indexBuffer: shape.indices,
    })
    l.geometries.set(shape, geometry)
  }
  return geometry
}

/** Starts the frame's draw calls over. */
export function beginFrame(): void {
  live().used = 0
}

/**
 * The next pooled piece, showing `shape`. A new mesh is made only when a frame has more calls than any before it;
 * a piece whose shape changes gets the new shape's geometry, shared by every piece of that shape.
 */
export function nextPiece(shape: Shape): Piece {
  const l = live()
  let piece = l.pool[l.used]
  if (!piece) {
    const uniforms = new UniformGroup({
      uModel: { value: identity(), type: 'mat4x4<f32>' },
      uColor: { value: new Float32Array([1, 1, 1, 1]), type: 'vec4<f32>' },
      uDither: { value: 0, type: 'f32' },
    })
    const shader = new Shader({
      glProgram: l.program.gl,
      gpuProgram: l.program.gpu,
      resources: { scene: l.scene, piece: uniforms },
    })
    const mesh = new Mesh({ geometry: geometryOf(l, shape), shader })
    const state = State.for2d()
    state.blend = false
    state.depthTest = true
    state.depthMask = true
    mesh.state = state
    l.root.addChild(mesh)
    piece = { mesh, uniforms, made: '', shape }
    l.pool.push(piece)
  } else if (piece.shape !== shape) {
    piece.mesh.geometry = geometryOf(l, shape)
    piece.shape = shape
  }
  l.used += 1
  if (l.used > l.top) l.top = l.used
  piece.mesh.visible = true
  return piece
}

/** Hides the pieces this frame did not use, and shows the frame. */
export function present(): void {
  const l = live()
  for (let i = l.used; i < l.top; i += 1) (l.pool[i] as Piece).mesh.visible = false
  l.top = l.used
  l.app.renderer.render(l.app.stage)
}

/** How many pieces exist, and how many the last frame showed. */
export const poolStats = (): { size: number; shown: number } => ({ size: live().pool.length, shown: live().used })
