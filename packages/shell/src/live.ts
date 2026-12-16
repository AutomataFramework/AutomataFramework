// `@automataframework/shell/live`: the page side of a live change, imported only by the script the Vite plugin adds
// while a game runs with `npm run dev`. Never in a game's build, and nothing `index.ts` imports reaches it.
export { startLive } from './features/live-card/client.ts'
