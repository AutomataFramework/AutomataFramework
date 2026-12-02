// The blockout's own words in English and Spanish, test words like the shell's test game's, in the shape the shell
// takes (a function for each word name, as Paraglide compiles them), written by hand so the fixture needs no compile.
type Book = Record<string, string>

const en: Book = {
  walkToTheGate: 'Walk to the gate',
  gateOpens: 'The gate opens.',
  gateSound: 'A heavy gate scrapes open.',
  findTheFlag: 'Find the flag.',
  findTheFlagGoal: 'Find the flag',
}
const es: Book = {
  walkToTheGate: 'Camina hasta la puerta',
  gateOpens: 'La puerta se abre.',
  gateSound: 'Una puerta pesada se abre chirriando.',
  findTheFlag: 'Encuentra la bandera.',
  findTheFlagGoal: 'Encuentra la bandera',
}
const books: Record<string, Book> = { en, es }

const say =
  (name: string) =>
  (_inputs?: Record<string, unknown>, options?: { locale?: string }): string =>
    (books[options?.locale ?? 'en'] ?? en)[name] ?? name

export const messages = Object.fromEntries(Object.keys(en).map((name) => [name, say(name)]))
