import type { FigureCloth, JointCollider } from '@automataframework/3d'
import type { Vector3D } from '@automataframework/core'
import { landmarks3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import type { GarmentSupports } from './worn.ts'

const triple = ({ x, y, z }: Vector3D): [number, number, number] => [x, y, z]

export function hairColliders(
  body: BodyMesh,
  { hat, rims }: GarmentSupports,
  { center, radius, halfWidth }: { center: Vector3D; radius: number; halfWidth: number },
) {
  const landmark = landmarks3D(body)
  const index = (name: string) => body.rig.joints.findIndex((entry) => entry.name === name)
  const head = index('head'),
    neck = index('neck_01')
  const capsule = (joint: number, start: Vector3D, end: Vector3D, size: number): JointCollider => ({
    shape: 'capsule',
    joint,
    offset3D: triple(start),
    tail3D: triple(end),
    radius: size + halfWidth,
  })
  const contacts: NonNullable<FigureCloth['hairColliders']>[number][] = [
    capsule(head, center, center, radius),
    capsule(neck, landmark('neck_01'), landmark('head'), radius * 0.55),
  ]
  if (hat) {
    const top = hat.inside(center, { x: 0, y: 1, z: 0 })
    if (Number.isFinite(top)) contacts.push(capsule(head, center, center, top))
    contacts.push({ shape: 'brim', joint: head, offset3D: triple({ ...center, y: hat.brimY - 0.005 }) })
  }
  for (const rim of rims)
    for (let i = 0; i < rim.length - 1; i += 2)
      contacts.push(capsule(neck, rim[i]!, rim[Math.min(i + 2, rim.length - 1)]!, 0.005))
  return contacts
}
