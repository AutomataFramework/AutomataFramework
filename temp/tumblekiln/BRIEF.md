# Tumblekiln: brief and plan

A one-act, side-on speed platformer with a 3D hero on a 2D path. It takes about a minute and a half. It is the tenth test of Automata Framework.

## The game

Saffi is a pangolin who runs embers for the potters of a hill town. The great kiln is going cold. She has to run the whole ridge and roll into its mouth.

- **Who plays:** someone who wants speed in the first ten seconds, on a phone, a keyboard or a gamepad.
- **What they do:** run, curl up and roll down hills, jump, and dart at things in the air. Three buttons at most: a stick, Jump and Roll.
- **What makes it fun:** slopes give speed and take it away. A loop, a ribbon over a ceiling and a long launch pay for keeping it.
- **What can go wrong:** clay crocks patrol the path. A hit scatters your beads. A hit with no beads, or a fall, costs one of three embers and goes back to the last lamp.
- **Left out:** bosses, more acts, online play, a story, a speed meter.

## Look target

A bright morning in a potters' country by the sea.

- **Ground:** terracotta cliffs cut open like a cake, with a glazed blue and white tile frieze along the top edge and thick grass over it, with cornflowers and daisies. The frieze draws the line the player reads at speed.
- **Landmarks:** loops are giant glazed rings. High roads are tiled slabs on columns. Huge jars, cypresses, olives and domed kilns stand behind the path.
- **Far away:** terraced hills, a turquoise sea, islands, tall painted clouds.
- **Hero:** marigold to vermilion scales, cream belly, long cobalt scarf. Nothing else in the world is orange above the grass, so she is always the first thing you see.
- **Camera:** side on, long lens, a little behind and above. She is a seventh of the screen high. It leads her, pulls back with speed and frames a whole loop.

## The bar

The side-on parts of Green Hill in Sonic Generations, and Splash Hill in Sonic 4: Episode I, as their own screenshots show them. A fresh critic puts our screenshots beside theirs, asks which is the better looking and better reading picture, and names the biggest gap. For each piece the critic also checks:

1. The hero is found in under a second in every frame, and her pose says what she is doing.
2. The line she runs on is the clearest edge in the picture, a second ahead of her at full speed.
3. The picture has a near, a middle and a far layer, each with its own detail, and none is bare.
4. Speed shows in the pose, the camera and the air, and not only in how fast the ground passes.
5. Nothing pops, flickers, slides or floats between two frames.

At most three rounds for each piece. Then a person sees it, with the gaps that are left.

## How it is built

- **One path, three numbers.** The course is a chain of points with a place, a direction and an up. On the ground the hero is a distance along it and a speed. In the air she is a place and a velocity. Loops and the ribbon are ordinary stretches of path, so she cannot leave the 2D line.
- **The path bends in depth.** The rules know nothing about it. Drawing turns path space into world space in one function.
- **Rules use the framework's own repeatable maths,** so any browser plays the same run.

## Order of work, each with its check

1. **First stretch:** a hill, a dip, a loop. Check that it looks like the target in moving pictures, and that running, rolling and jumping feel right.
2. **The rest of the act:** crocks, lids, bellows, ribbon, launch, kiln. Check that a coded player wins with no screen, and that a careless one loses.
3. **Finish:** sound, screens, phone sizes. Check whole runs in the built game at three sizes.

## Framework skills

| Skill                                                                              | Use here                                                                                     |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| automata-core, where-things-go, code-or-json, use-the-tools, find-an-example       | Read. Commands and layout.                                                                   |
| choose-a-look                                                                      | Used. Modern, for glaze and long shadows.                                                    |
| inspect-before-showing                                                             | Used for its 11 questions. Its command refuses hand-made scenes.                             |
| build-an-environment, dress-with-anatomy, build-a-piece                            | Skipped. They fit plans of rooms with floors, not a ribbon that goes upside down.            |
| author-a-character, import-a-clip, direct-a-performance                            | Skipped. The base figure is for people, and Saffi is a pangolin. The key-pose list was used. |
| author-2d-scene                                                                    | Read. Its advice on layers and value applies to a side-on view.                              |
| brief-an-asset, prepare-a-prop, prepare-a-texture, prepare-a-sound, make-pixel-art | Skipped. Nothing comes from outside. Everything is made in code.                             |
