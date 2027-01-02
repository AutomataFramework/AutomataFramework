import { physicalEV100, referenceEV } from '../../camera-physical/exposure.ts'
import { screenLight } from '../../global-light/screen/bounce.ts'
import { lateCards } from '../late.ts'
import { finishScreen } from '../finish.ts'
import { physicalOcclusion } from '../../shaders/occlusion/horizons.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { filmLength, filmOffset } from '../../shaders/shared/layout.ts'
import { screenOffset } from '../../shaders/screen/layout.ts'
import { currentPicture, nativeColour, nativeScreen } from '../geometry/read.ts'
import { screenPass, type RenderOwner } from '@automataframework/core/render'
import { screenData3D, gridOffset3D } from './screen-data.ts'
import { retroScreen, defaultRetroScreen } from '../../shaders/screen/screen.ts'
import { screenNode } from './screen.ts'
import type { RenderNode } from '../types.ts'
import type { Scene } from 'three/webgpu'
import type { FrameView3D, ScenePass } from '../types.ts'

export function screenSource(passes?: PassSettings, water?: boolean): [string, string] {
  if (passes && passes.motionBlur !== 'off') return ['blurred', 'motion-blur']
  if (water) return ['water', 'clear-and-water']
  return passes?.reflections === 'screen' ? ['reflected', 'reflection-blend'] : ['colour', 'forward']
}

export function screenPost(
  owner: RenderOwner,
  settings: Parameters<typeof screenData3D>[0] & {
    edges: boolean
    outline?: import('../../appearance/types.ts').LookSettings['outline']
  },
  passes: PassSettings | undefined,
  orthographic: boolean,
  gridLines: number,
  late: Scene,
  viewport?: ScenePass['viewport'],
  image = 'colour',
  after = 'forward',
  capsules?: {
    source: import('@automataframework/core/render').ShaderSource
    data: Float32Array
    update(draws: FrameView3D['draws']): void
  },
) {
  const { targets, renderer } = owner
  const screenSize = nativeScreen.get(owner) ? targets : renderer.domElement
  targets.add('screen', {
    format: 'rgba8unorm',
    size: { width: screenSize.width, height: screenSize.height },
  })
  const features = settings.grade?.deband ? ['DEBAND'] : []
  // Fixed and scaled grids need the same one-sided depth normals at their edges.
  const gridFeatures = gridLines ? ['LINE_DISTANCE'] : []
  const scaled = passes?.lineDistance ? gridFeatures : []
  features.push(...scaled)
  const screen = new Float32Array(36)
  const ambient = viewport ? (passes?.ambientOcclusion ?? 'off') : 'off'
  const occluded = ambient !== 'off' || !!capsules
  const film = new Float32Array(filmLength * 4)
  const scale = ambient === 'half' ? 0.5 : 1
  const gridSizes = gridLines && (settings.edges || occluded) ? new Float32Array(4) : undefined
  const sizes = gridSizes ? { grid: gridSizes } : {}
  const finish: RenderNode[] = []
  image = screenLight(owner, passes, finish, image, orthographic)
  const picture = settings.edges || occluded ? 'finished' : image
  if (occluded) {
    const occlusionFeatures = [...gridFeatures, ...(capsules && ambient === 'off' ? ['CONTACT_ONLY'] : [])]
    targets.add('occlusion', { format: 'rgba8unorm', scale, filter: 'linear' })
    finish.push(
      screenNode({
        name: 'ambient-occlusion',
        source: capsules?.source ?? physicalOcclusion,
        output: 'occlusion',
        inputs: { depth: 'depth', film, ...sizes, ...(capsules && { capsules: capsules.data, owners: 'owner' }) },
        choice: { features: orthographic ? ['ORTHOGRAPHIC', ...occlusionFeatures] : occlusionFeatures },
      }),
    )
  }
  if (picture === 'finished') {
    targets.add('finished', { format: 'rgba8unorm', filter: 'linear' })
    finish.push(
      screenNode(
        finishScreen(
          image,
          film,
          settings.edges,
          passes?.outlineSeams,
          occluded,
          scaled.length ? gridSizes : undefined,
          !!capsules,
          settings.outline,
        ),
      ),
    )
  }
  if (viewport)
    nativeColour.set(owner, async (phase) => {
      const { width, height } = targets
      const output = owner.renderTexture('native Vintage', { width, height, colour: 'rgba8unorm' })
      const pass = screenPass(renderer)
      const values = screen.slice()
      values[screenOffset.bloomMode] = -1
      values.set([width, height], screenOffset.outputSize)
      try {
        pass.draw(owner.programs.program(defaultRetroScreen, { features }), output.target, {
          picture: currentPicture(owner, phase === 'postSolid' ? 'colour' : picture),
          owners: targets.get('owner'),
          settings: values.subarray(0, screenOffset.film),
          film: values.subarray(screenOffset.film),
        })
        return await owner.read(output.texture)
      } finally {
        pass.destroy()
        output.destroy()
      }
    })

  return {
    update({ draws, camera, width, height }: FrameView3D, time: number) {
      capsules?.update(draws)
      if (finish.length) {
        const { x, y, z } = camera.position3D
        gridSizes?.set([width, height, Math.round(width * scale), Math.round(height * scale)])
        film.set([x, y, z], filmOffset.eye)
        film.set(draws.projection, filmOffset.projection)
      }
      const stage = camera.projection.type === 'orthographic'
      const offset = gridOffset3D(draws.projection, width, height)
      const data = screenData3D(
        settings,
        time,
        [screenSize.width, screenSize.height, ...offset],
        stage || !viewport || passes?.sky === 'scattering' || (!!passes && passes.clouds !== 'off'),
        viewport && camera.physical ? 2 ** (referenceEV - physicalEV100(camera.physical)) : 1,
      )
      screen.set(data.subarray(0, 36))
      screen[screenOffset.gridWidth] = width
      screen[screenOffset.gridHeight] = height
    },
    nodes: [
      ...finish,
      lateCards(finish.at(-1)?.name ?? after, picture, late, undefined, viewport),
      screenNode({
        name: 'screen',
        source: passes?.bloomKeys ? retroScreen(passes.bloomKeys) : defaultRetroScreen,
        choice: { features },
        output: 'screen',
        inputs: {
          picture,
          owners: 'owner',
          settings: screen.subarray(0, screenOffset.film),
          film: screen.subarray(screenOffset.film),
        },
      }),
    ],
  }
}
