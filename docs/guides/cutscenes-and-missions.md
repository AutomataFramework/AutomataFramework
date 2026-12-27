# Cutscenes and missions

![The shoulder camera facing the courtyard wall](pictures/cutscenes-and-missions.png)

Give the mission one observable goal, such as reaching a gate. Register completion once, then
start a sequence that points the camera towards the exit. Hold movement only for the player
watching the sequence.

Put the objective change in the game rule. Make the sequence skippable and release the camera
when it ends. Finish the mission once by watching and once by skipping. Both runs should leave
the gate open, restore control and award exactly one completion.

[Reproduce](../guides.md#reproduce-a-picture) state [`cutscenes-and-missions`](states.json) from [`camera`](../../packages/examples-3d/camera/src/main.ts)
with `automata shot --tick 0 --size computer --file cutscenes-and-missions.png`.
