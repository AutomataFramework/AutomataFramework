import { test, expect } from 'bun:test'
import { boneNames3D, readGlb3D, readRig3D } from '../../../src/scene.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
test('FIG-4 both naming conventions resolve all 22 landmarks', () => {
  const names = boneNames3D()
  const unreal = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']
  const mixamo = ['mixamorig1:Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']
  const expected = ['hips', 'spineLower', 'spineMiddle', 'spineUpper', 'neck', 'head']
  for (const side of ['Left', 'Right']) {
    unreal.push(
      ...['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map(
        (name) => name + '_' + side[0]!.toLowerCase(),
      ),
    )
    mixamo.push(
      ...['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'].map(
        (name) => 'mixamorig:' + side + name,
      ),
    )
    expected.push(
      ...['shoulder', 'upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot', 'toes'].map(
        (name) => name + side,
      ),
    )
  }
  expect(unreal.map(names)).toEqual(expected)
  expect(mixamo.map(names)).toEqual(expected)
  expect(unreal.map(boneNames3D('own'))).toEqual(unreal)
  expect(names('index_01_l')).toBe('index_01_l')
  const rename = boneNames3D('humanoid', { pelvis: 'head' })
  expect(rename('pelvis')).toBe('head')
  const result = readRig3D(checked(readGlb3D('hero.glb', glb(bendy()))), 'hero.glb', rename)
  if (result.ok) throw new Error('accepted duplicate names')
  expect(result.problems[0]!.message).toContain('pelvis and head')
})
