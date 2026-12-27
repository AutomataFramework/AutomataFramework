const landmarks: Record<string, string> = {
  pelvis: 'hips',
  hips: 'hips',
  spine01: 'spineLower',
  spine: 'spineLower',
  spine02: 'spineMiddle',
  spine1: 'spineMiddle',
  spine03: 'spineUpper',
  spine2: 'spineUpper',
  neck01: 'neck',
  neck: 'neck',
  head: 'head',
}
for (const side of ['Left', 'Right']) {
  const prefix = side.toLowerCase()
  for (const [bone, unreal, mixamo] of [
    ['shoulder', 'clavicle', 'shoulder'],
    ['upperArm', 'upperarm', 'arm'],
    ['lowerArm', 'lowerarm', 'forearm'],
    ['hand', 'hand', 'hand'],
    ['upperLeg', 'thigh', 'upleg'],
    ['lowerLeg', 'calf', 'leg'],
    ['foot', 'foot', 'foot'],
    ['toes', 'ball', 'toebase'],
  ] as const) {
    landmarks[unreal + prefix[0]] = bone + side
    landmarks[prefix + mixamo] = bone + side
  }
}
/** Lists recognised humanoid bones. */
export const humanoidBoneNames = Object.freeze(landmarks)
/** Defines the naming rules for joint lookup. */
export type BoneNames = (name: string) => string
/**
 * Builds a bone naming scheme for a rig.
 * @param names - Naming convention.
 * @param joints - Custom joint mappings.
 */
export function boneNames(
  names: 'humanoid' | 'own' = 'humanoid',
  joints: Readonly<Record<string, string>> = {},
): BoneNames {
  return (name) => {
    if (Object.hasOwn(joints, name)) return joints[name]!
    if (names === 'own') return name
    const key = name
      .toLowerCase()
      .replace(/^mixamorig\d*/, '')
      .replace(/[^a-z0-9]/g, '')
    return Object.hasOwn(landmarks, key) ? landmarks[key]! : name
  }
}
