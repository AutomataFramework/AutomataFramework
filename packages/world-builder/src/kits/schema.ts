import { blueprint, type BlueprintFile, type BlueprintNode as Node3D } from '@automataframework/3d/scene'
import { z } from 'zod'

type InputNode<Node> = Node extends Node3D
  ? Omit<Node, 'id' | 'body' | 'else'> & { id?: string } & (Node extends { body: Node3D[] }
        ? { body: BlueprintNode[] }
        : {}) &
      (Node extends { kind: 'if' } ? { else?: BlueprintNode[] | undefined } : {})
  : never
/** Describes a construction node in a kit blueprint. */
export type BlueprintNode = InputNode<Node3D>
/** Defines a parameterised kit for assembling geometry. */
export type Blueprint = Pick<BlueprintFile, 'id' | 'parameters' | 'snaps'> & { body: BlueprintNode[] }

/** Validates the structure of a kit blueprint. */
export const blueprintSchema = z.preprocess(blueprint.fromLegacy!, blueprint.schema)
