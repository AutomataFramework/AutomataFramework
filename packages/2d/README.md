# @automataframework/2d

Drawing for 2D games, on PixiJS. Formats may change.

## Things that glide

A thing with a `position2D` and a `shape2D`, `sprite2D` or `label2D` is drawn by the draw system (`drawSet2D` in a
game's `draw` group). The game steps 60 times a second, but a screen may draw 120 times a second or more, so each
thing is drawn between where it was a tick ago and where it is now, by how far along the next step the frame is
(`stepShare()` from core). Moving things glide on every screen and at every game speed; a picture's turn takes the
short way round.

The stage notes where each thing was before each step (Double Buffer). It never writes the state, so hashes, saves
and replays are the same as before. A thing made this tick, a new game, a retry, a load and a jump in a replay are
drawn where they are, never slid. A still picture (a pause, a menu) is drawn at the newest tick.

What a game draws by hand is not moved for it: read `stepShare()` to do the same.
