# __TITLE__

Reach the gold cube three times to win. Style switches between Vintage and Modern.

The person making this game may be new to code. Explain what changed in plain words.
Ask before deleting a file, adding a package or running `npm run link`, which makes the whole folder public.

Run `npm install` once to copy the base figure and build the room. After editing the room, run `npm run prepare`.
Run `npm run check` after each change.
Passing `npm run check` alone does not mean the game is done. Pass the Gauntlet or write down the remaining gaps.

To make a whole game from one request, follow `.agents/skills/build-a-game/SKILL.md` from its first milestone.
It fills `docs/wiki/README.md` and `docs/wiki/QUEUE.md` and gets a yes from the person before any game code.
Run `npm run team` to see whether one agent or a team does the work.

Follow `.agents/skills/run-the-gauntlet/SKILL.md` on one small area before building the rest, then on each
important piece. First check that it plays well with plain shapes, then that it is fun, then that it looks good.
Compare it blind with screenshots from a released game in the same style or an AI-generated "reimagine this"
version of its own screenshot. Allow up to three rounds per part, each with a fresh critic. Always judge the last fix.
Finish with one full playthrough by a critic who has never seen the game.
Before a person plays, run `automata playtest coldplay` and, when available, `automata playtest all`.
Tell the person what the reports found.

## Where to work

- `public/automata.json` lists the files the game loads. Put controls, page and theme in `public/config/`.
- `public/screens/` holds menus, the flow between screens and what shows over play.
- `public/content/` holds what the game is made of. `public/content/yard.json` says where things stand.
- `src/` holds the game code, including the rules in `src/rules.ts`.
- `messages/` holds the game's words, one file per language.

Every feature works in code alone or with the same data in hand-written JSON files, without an editor.

## Open the skill that fits the change

Start with `.agents/skills/automata-core/SKILL.md` for the command pairs, game state and task list.
- `.agents/skills/build-a-game/SKILL.md` to plan and build a whole game from one request.
- `.agents/skills/author-2d-scene/SKILL.md` to light and polish a layered scene.
- `.agents/skills/make-pixel-art/SKILL.md` to draw pixel art or prepare generated sprites, tiles and textures.
- `.agents/skills/build-a-piece/SKILL.md` for a solid 3D prop.
- `.agents/skills/build-an-environment/SKILL.md` to lay out, light and inspect a 3D scene.
- `.agents/skills/choose-a-look/SKILL.md` to set up Vintage and Modern, their atmosphere and tiers.
- `.agents/skills/dress-with-anatomy/SKILL.md` to fit trim, decals and signs to a scene.
- `.agents/skills/prepare-a-prop/SKILL.md` to bring a .glb model into a scene.
- `.agents/skills/brief-an-asset/SKILL.md` when asking someone to make a model, reference picture, texture or sound.
- `.agents/skills/prepare-a-texture/SKILL.md` when an exported map, sign or decal needs to go into a game.
- `.agents/skills/prepare-a-sound/SKILL.md` when a recording or exported sound needs to go into a game.
- `.agents/skills/author-a-character/SKILL.md` to make a character from a base figure and an appearance recipe.
- `.agents/skills/import-a-clip/SKILL.md` to fit a BVH capture to a figure and keep its credit.
- `.agents/skills/direct-a-performance/SKILL.md` to script motion, a two-actor scene, an ensemble or speech.
- `.agents/skills/where-things-go/SKILL.md` to find a file or add one.
- `.agents/skills/code-or-json/SKILL.md` to decide where to keep game data.
- `.agents/skills/use-the-tools/SKILL.md` to check a change, try a move or take a picture.
- `.agents/skills/find-an-example/SKILL.md` to find a small game that shows one feature.
- `.agents/skills/reimagine-this/SKILL.md` to turn a real capture into a better-looking target.
- `.agents/skills/run-the-gauntlet/SKILL.md` to judge play, fun and looks.
- `.agents/skills/inspect-before-showing/SKILL.md` before sharing a 3D picture or link.

Both skills folders belong to the framework. Run `npm run check -- --fix` to put the skills back.
This `AGENTS.md` belongs to the person making the game. They can change it freely.
