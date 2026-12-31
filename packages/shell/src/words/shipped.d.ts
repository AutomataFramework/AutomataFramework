// Font addresses come from the game's build. The message files remain ordinary JSON outside the shell build.
declare module '@automataframework/shell/fonts/*.woff2?url' {
  const address: string
  export default address
}
declare module '@automataframework/shell/messages/*' {
  const words: Record<string, string>
  export default words
}
