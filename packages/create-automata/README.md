# create-automata

Makes a new game with Automata Framework: `npm create automata my-game`. Formats may change.

The first time you run it in a terminal, choose one agent or name an agent for each role.
The choice is saved in your personal `team.json` for future games. Run `npm run team` in a game to see it.
Press Escape or run `npm create automata my-game -- --no-team` to skip setup this time.
Scripts and pipes skip setup automatically.

Before publication, use `create-automata my-game --3d --tarballs <folder>` with the output of
`bridge-pack.ts`. Keep that folder beside the game. The generated workspace pins framework
dependencies to the local archives. Run `pnpm install --offline` with the other dependencies
already cached, then `pnpm dev`. Omit the flag to use published packages.
