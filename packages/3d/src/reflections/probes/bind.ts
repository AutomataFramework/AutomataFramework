export function bindReflections<InputValue>(
  surface: { source: { features: readonly string[] }; features?: string[]; inputs: Record<string, InputValue> },
  light: { features: readonly string[]; inputs: Record<string, InputValue> } | undefined,
  mode: string | undefined,
  field: { reflectionProbes?: Float32Array } | undefined,
  records: (data: Float32Array) => InputValue,
) {
  const { source, features, inputs } = surface
  if (light && source.features.includes('IBL')) {
    features?.push(...light.features)
    Object.assign(inputs, light.inputs)
  }
  const cubes = field?.reflectionProbes
  if (cubes && source.features.includes('LOCAL_PROBES') && (mode === 'probes' || mode === 'screen')) {
    features?.push('LOCAL_PROBES')
    inputs.reflectionCubes = records(cubes)
  }
}
