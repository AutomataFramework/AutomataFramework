import { shaderKind } from '@automataframework/core'

export default {
  modules: [
    // The check cannot see the shaders a game brings once its files are loaded, so they are named here too.
    { name: 'gull-street', kinds: [shaderKind(['evening sky', 'car paint'])] },
    { name: '@automataframework/world-builder' },
    { name: '@automataframework/characters' },
  ],
}
