import { numbers } from './pose.ts'
import { matches } from './expected.ts'

const checks = {
  checkPose(bytes: number[]) {
    const input = new Uint8Array(bytes)
    return [matches(numbers(input)), matches(numbers(input))]
  },
}
export type PosePage = typeof checks
Object.assign(window, checks)
