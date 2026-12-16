// The name the dev server's message for a changed content file goes by, shared by the plugin (Node) and the page.
export const contentEvent = 'automata:content'

/** A changed content file, as the plugin sends it: its id and path in `automata.json`, and its text. */
export type Change = { id: string; path: string; text: string }
