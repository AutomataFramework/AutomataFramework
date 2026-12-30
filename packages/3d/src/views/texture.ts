import type { RenderOwner, RenderTexture, RenderTextureDescription } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'
import { buildingNode } from '../render-graph/building.ts'
import type { SecondView } from './types.ts'

type Session = {
  request(into: RenderTexture, view: SecondView): void
  release(into: RenderTexture): void
}
export const sessions = attachment<RenderOwner, Session>()
const owners = attachment<RenderTexture, RenderOwner>()

/** Allocate a persistent camera picture. Pass it to drawSprite3D to display it.
 * @param owner - Render owner from a node's build context.
 * @param name - Texture name shown in the frame trace.
 * @param description - Picture dimensions and attachments.
 * @example `createRenderTexture(owner, 'gate', { width: 320, height: 180, colour: 'rgba8unorm' })`
 */
export function createRenderTexture(
  owner: RenderOwner,
  name: string,
  description: RenderTextureDescription,
): RenderTexture {
  const texture = owner.renderTexture(name, description)
  const destroy = texture.destroy
  owners.set(texture, owner)
  texture.destroy = () => {
    if (!owners.get(texture)) return
    owners.delete(texture)
    sessions.get(owner)?.release(texture)
    destroy()
  }
  return texture
}

/** Request a second camera from beforeDraw3D or a node update. Pictures publish together at frame end.
 * @param owner - Owner of the camera picture.
 * @param into - Texture from createRenderTexture.
 * @param view - Camera and optional look overrides.
 * @example `renderView(owner, gate, { camera })`
 */
export function renderView(owner: RenderOwner, into: RenderTexture, view: SecondView): void {
  const node = buildingNode.get(owner)
  if (node !== undefined) throw Error('Cannot call renderView inside build of "' + node + '".')
  const session = sessions.get(owner)
  if (!session || owners.get(into) !== owner) throw Error('Use a live texture of this 3D stage.')
  session.request(into, view)
}

/** Release a camera picture, its graph and its private history.
 * @param owner - Owner of the camera picture.
 * @param into - Texture to release.
 * @example `releaseView(owner, gate)`
 */
export function releaseView(owner: RenderOwner, into: RenderTexture): void {
  const held = owners.get(into)
  if (!held) return
  if (held !== owner) throw Error('This picture belongs to another owner.')
  into.destroy()
}
