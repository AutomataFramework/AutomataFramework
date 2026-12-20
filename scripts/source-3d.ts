// Bun reads the workspace aliases directly. Plain Node needs them before the first package build.
export const sourceHook = async () =>
  process.versions.bun
    ? undefined
    : (await import('node:module')).registerHooks({
        resolve(name, context, next) {
          if (name === '@automataframework/3d/scene' || name === '@automataframework/3d/bake')
            return next(new URL('../packages/3d/src/' + name.split('/').at(-1) + '.ts', import.meta.url).href, context)
          if (name === '@automataframework/core' || name === '@automataframework/build-3d')
            return next(new URL('../packages/' + name.split('/')[1] + '/src/index.ts', import.meta.url).href, context)
          return next(name, context)
        },
      })
