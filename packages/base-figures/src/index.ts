function baseFigure3D<const Id extends string>(id: Id) {
  return {
    id,
    template: `templates/${id}.json`,
    origin: 'generated',
    content: { id, kind: 'figure3D', path: `figures/${id}.json` },
    asset: { id: `${id}-body`, kind: 'model3D', role: 'figure', path: `models/${id}.glb` },
    splat: `models/${id}.splat.glb`,
  } as const
}

/** The bundled base figures with their template, content and model paths. */
export const automataBase = [baseFigure3D('automata-boy'), baseFigure3D('automata-girl')] as const
