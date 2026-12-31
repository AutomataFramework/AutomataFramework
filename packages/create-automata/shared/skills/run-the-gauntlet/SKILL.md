---
name: run-the-gauntlet
description: Use when the first area or an important piece is playable. Judge play, fun and looks.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Run the gauntlet

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

## How it works

One agent builds. A separate critic plays the running game. Reading the code does not count.
Run `npm run build` and capture real frames and motion at computer and phone sizes.
Have the critic play the piece at both sizes and name the biggest gap they saw.
The builder fixes that gap, runs `npm run check`, rebuilds and records fresh captures.
A fresh critic plays the new build and judges the fix.

## What gets judged

All three must pass. Great looks cannot make up for weak play.

### 1. Plays well

- Controls respond at once on keyboard, controller and touch.
- The camera never hides the player.
- A new player knows what to do within 30 seconds.
- Every death or failure feels fair.
- The game holds 60 frames a second.

### 2. Fun

- Something enjoyable happens in the first minute.
- The player has a real choice to make or a skill to improve.
- Something new arrives every minute or two.
- The critic can name a reason to play again.

### 3. Looks good

Choose either two or three screenshots from a released game in the same style, or an AI-generated version
of the game's own screenshot made with the prompt "reimagine this".
Use `.agents/skills/reimagine-this/SKILL.md` to make and choose that target.
Cover the names and mix the reference images with frames from the game in random order.
Ask the critic to identify the reference before playing. Judge stills and motion at computer and phone sizes.
Pass only if the critic cannot reliably pick out the reference and the game holds up in motion.

## Rules

- Start with plain shapes. Get play right first, then fun, then looks.
- Pass all three in one small area before building the rest. Repeat for each important piece. Skip only small fixes.
- Allow at most three rounds per part. Use a fresh critic each round. If a separate agent is unavailable, reset
  the context and judge the running game and captures before reading code.
- Always judge the last fix, even in round three. That verdict completes the round.
- After round three, show the person making the game what they can play and which gaps remain.
  Wait for their answer before a fourth round. On a one-shot run with nobody available, write down the gaps
  clearly and keep going.
- Finish with one full playthrough by a critic who has never seen the game.

Passing `npm run check` alone does not mean the game is done. Pass the Gauntlet or write down the remaining gaps.
