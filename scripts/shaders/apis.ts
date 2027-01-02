export function shaderApis(args: readonly string[]): ('webgpu' | 'webgl2')[] {
  if (args.length === 0) return ['webgpu', 'webgl2']
  const [flag, api] = args
  if (args.length !== 2 || flag !== '--api' || (api !== 'webgpu' && api !== 'webgl2'))
    throw new Error('Expected --api webgpu or --api webgl2.')
  return [api]
}
