import { blueprint3D, type BlueprintFile3D, type BlueprintNode3D as Node3D } from '@automataframework/3d/scene'
import { z } from 'zod'

type InputNode<Node> = Node extends Node3D
  ? Omit<Node, 'id' | 'body' | 'else'> & { id?: string } & (Node extends { body: Node3D[] }
        ? { body: BlueprintNode3D[] }
        : {}) &
      (Node extends { kind: 'if' } ? { else?: BlueprintNode3D[] | undefined } : {})
  : never
export type BlueprintNode3D = InputNode<Node3D>
export type Blueprint3D = Pick<BlueprintFile3D, 'id' | 'parameters' | 'snaps'> & { body: BlueprintNode3D[] }

export const blueprintSchema3D = z.preprocess(blueprint3D.fromLegacy!, blueprint3D.schema)
