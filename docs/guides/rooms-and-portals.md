# Rooms and portals

![A doorway in the sectors example](pictures/rooms-and-portals.png)

Start with two adjacent rooms and a single shared doorway. In the sectors plan, name each room
and connect the opening to its neighbour. Rebuild the environment after changing the plan.
Keep the opening inside the wall and wide enough for the player’s collision shape.

Walk up to the threshold, look sideways and cross it in both directions. The next room should
appear through the opening before you step inside. If it disappears at an angle, inspect the
portal corners and room assignment before changing camera clipping distances.

[Reproduce](../guides.md#reproduce-a-picture) state [`rooms-and-portals`](states.json) from [`sectors`](../../packages/examples-3d/sectors/src/main.ts)
with `automata shot --tick 0 --size computer --file rooms-and-portals.png`.
