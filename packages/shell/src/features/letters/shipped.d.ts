// The shell's own font files and packs, reached through the package's own name so a game's build writes each as a file
// of its own (the shell's build leaves `@automataframework/*` outside). A font is imported with `?url`: its address.
declare module '@automataframework/shell/fonts/*.woff2?url' {
  const address: string
  export default address
}
declare module '@automataframework/shell/messages/*' {
  const words: Record<string, string>
  export default words
}
