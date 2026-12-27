import type { Loaded } from '../check-words/words.ts'

type Child = {
  id: string
  parent?: string
  components?: {
    sprite2D?: { shading?: string; order?: number }
    group2D?: unknown
    groundShadow2D?: { order?: number }
  }
}
type Group = { objects?: Child[] }
export function groupNotes(file: Loaded, say: (message: string) => void, standalone: boolean) {
  const scene = file.value as Group & { prefabs?: Record<string, Group> }
  for (const group of [scene, ...Object.values(scene.prefabs ?? {})]) {
    if (!Array.isArray(group.objects)) continue
    const items = new Map(group.objects.map((item) => [item.id, item]))
    for (const item of group.objects) {
      const { sprite2D, groundShadow2D } = item.components ?? {}
      if (groundShadow2D && sprite2D && (sprite2D.order ?? 0) < (groundShadow2D.order ?? 0))
        say(`Note: ${file.path} ${item.id} draws groundShadow2D over its own figure. Lower the shadow order.`)
      if (!sprite2D?.shading && !groundShadow2D) continue
      let parent = item.parent
      const seen = new Set<string>()
      while (parent && !seen.has(parent)) {
        seen.add(parent)
        const ancestor = items.get(parent)
        if (ancestor?.components?.group2D) {
          if (groundShadow2D)
            say(`Note: ${file.path} ${item.id} ignores groundShadow2D inside group ${parent}. Put it on the group.`)
          if (standalone && sprite2D?.shading)
            say(
              `Note: ${file.path} ${item.id} ignores shading inside group ${parent}. The group takes the shading of the stage.`,
            )
          break
        }
        parent = ancestor?.parent
      }
    }
  }
}
