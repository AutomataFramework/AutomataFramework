---
name: find-an-example
description: Use when looking for a small working game that shows how to add one feature.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Find an example

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

In [the public examples][1], look under examples
for the name below. For instance, `core/say-hello` is in examples/core/say-hello.
Each small game shows one thing. Read its README, then open main.ts.

| To see how to … | Example |
| --- | --- |
| Open a game, pause and resume | `core/open-a-window` |
| Set up the splash, menu, loading and win screens | `core/page-around-the-game` |
| Move with touch, a gamepad, keys, a mouse or a trackpad and remap controls | `core/move-with-anything` |
| Join a local game, score as a player and change players from pause | `core/play-together` |
| Make or join an online room with rollback and reconnects | `core/play-online` |
| Offer settings and accessibility choices | `core/settings-for-everyone` |
| Save at checkpoints and in slots, then load a save | `core/save-and-come-back` |
| Play music and sounds and adjust volume | `core/music-and-sounds` |
| Add languages and the game's own words | `core/say-hello` |
| Record a round, replay it and change game speed | `core/record-and-replay` |
| See changes to JSON files while the game runs | `core/change-it-live` |
| Ship episodes and editions | `core/one-more-episode` |
| Fill any screen and move through a world bigger than the screen | `core/wide-world` |
| Use timers, dice, state stacks, HUD hearts and nearby action hints | `core/little-helpers` |
| Drive game rules, flags, item counts and cooldowns from code or JSON | `core/game-rules` |
| Take damage, flash on hits, shake the screen, heal and fall | `core/take-a-hit` |
| Light checkpoints, cross doors between rooms, trip traps, retry runs and roll credits | `core/checkpoints-and-doors` |
| Show signposts, pull in pickups, target nearby things and count down on resume | `core/signs-and-fair-play` |
| Track goals, give characters daily schedules and remember player choices | `core/a-day-in-town` |
| Find grid and graph routes around gates and walk along a path | `core/find-the-way` |

## Match the installed version

These examples match the [framework packages in preview 326][2].
That release predates the 3D packages. For 3D, use the examples in your own framework checkout.

[1]: https://github.com/AutomataFramework/AutomataFrameworkExamples/tree/af90997bd204809639cee6edda1e0f3afa1d4262
[2]: https://github.com/AutomataFramework/AutomataFramework/tree/bcb4c2d10814911b2217d757e7f66a56bd5ec245/packages
