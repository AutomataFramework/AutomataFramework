import type { ZodType } from 'zod'
/** The parts of a Zod schema that say what is inside a value. Packages may bring their own copy of Zod. */
export type Definition = {
  type: string
  shape?: Readonly<Record<string, ZodType>>
  items?: readonly ZodType[]
  options?: readonly ZodType[]
  defaultValue?: unknown
  getter?: () => ZodType
} & Partial<Record<'element' | 'valueType' | 'catchall' | 'rest' | 'innerType' | 'in' | 'out', ZodType | null>>
export function insideOf(schema: ZodType | null | undefined, value: unknown) {
  return schema ? definitionOf(selectedSchema(schema, value)) : undefined
}
export function definitionOf(schema: ZodType): Definition {
  const definition = schema.def as unknown as Definition
  if (definition.type === 'pipe' && definition.in?.def.type === 'transform' && definition.out)
    return definitionOf(definition.out)
  return definition
}

/** What says what is inside this value: the schema within any wrappers, or the form of a union that takes the value. */
export function selectedSchema(schema: ZodType, value: unknown): ZodType {
  const definition = definitionOf(schema)
  const { innerType, in: input, getter, options } = definition
  const inner = innerType ?? input ?? getter?.() ?? options?.find((form) => form.safeParse(value).success)
  return inner ? selectedSchema(inner, value) : schema
}
