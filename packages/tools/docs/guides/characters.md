# Characters

![The figure comparison scene](pictures/characters.png)

Press B to see the authored pair, V to compare mesh and splat views and Space to inspect faces
and hands. Check sleeve seams and the shape of each hand before adding motion.

Start with a base template from `@automataframework/base-figures`. Use `defaultAppearance` from
`@automataframework/characters/author` to make a recipe. Change one body measurement, rebuild the
figure and compare the same pose. In the game, load the character once, spawn a figure for each
actor and give each actor its own animation state.

[Reproduce](../guides.md#reproduce-a-picture) state [`characters`](states.json) from [`figure`](../../packages/examples-3d/figure/src/main.ts)
with `automata shot --tick 0 --size computer --file characters.png`.
