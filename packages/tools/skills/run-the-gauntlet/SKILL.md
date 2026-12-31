---
name: run-the-gauntlet
description: Use when the game first plays or an important piece is built, to compare it with a bar and improve it.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Run the gauntlet

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

A passing check says the game runs. This loop asks whether it is good. Run it as soon as the game can be played from
start to finish, before building the rest. Run it again on each important piece. Skip it for small fixes.

1. **Choose a bar.** Pick something you can look at and compare with, such as a game the person likes, a reference
   picture or a test like “a new player wins without help”. Ask the person making the game. If they have no bar in
   mind, suggest one in a sentence and carry on.
2. **Pick one small piece.** Movement, the first room and the score display are each a piece. Judge them separately.
3. **Look at the real game.** Run `npm run build`, take pictures with `npm run shot` and play the piece.
   Reading the code does not count.
4. **Compare it with the bar.** Use a critic who did not build the piece. If you can start a second agent, give it the
   bar and the game without your reasons. If you cannot, look at the pictures before you look at the code.
   With two pictures, cover the names, mix the order and say which is better.
5. **Name the biggest gap.** Say what you saw and what the bar does better. Fix that gap, run `npm run check` and
   go back to step 3.

Each comparison is one round. Stop when the piece meets the bar or after the third round, whichever comes first.

## Show a person

Ask the person making the game to play the piece with `npm run dev`. In plain words, tell them what to try, what the
bar was, what got better and which gaps are left. Do not start a fourth round or build on the piece until they answer.
