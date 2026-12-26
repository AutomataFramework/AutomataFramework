import { blueprint, type BlueprintFile, type BlueprintNode as Node3D } from '@automataframework/3d/scene'
import { z } from 'zod'

type InputNode<Node> = Node extends Node3D
  ? Omit<Node, 'id' | 'body' | 'else'> & { id?: string } & (Node extends { body: Node3D[] }
        ? { body: BlueprintNode[] }
        : {}) &
      (Node extends { kind: 'if' } ? { else?: BlueprintNode[] | undefined } : {})
  : never
export type BlueprintNode = InputNode<Node3D>
export type Blueprint = Pick<BlueprintFile, 'id' | 'parameters' | 'snaps'> & { body: BlueprintNode[] }

export const blueprintSchema = z.preprocess(blueprint.fromLegacy!, blueprint.schema)
