# Build queue

One row is one slice that can be played alone. No file is in two rows that are open at once.
State is one of waiting, building, review, done, cut. A row is done only after the critic and the reviewer pass it.
Add the M1 and M2 rows above the five ship rows. After feature freeze add no row. A new idea goes on the Cut List.

| Row | Milestone | Slice | Wiki headings | Files it owns | Needs | State |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | M3 | The first 30 seconds teach the game through play | 4 | | | waiting |
| S2 | M3 | Fail, death, retry, pause, restart and ending loops, with no way to get stuck | 6 | | | waiting |
| S3 | M3 | Sound mix and feel, with cues, music and effects balance, and mute | 10 | | | waiting |
| S4 | M3 | Menus, settings, save and resume, by touch, keys and pad, with contrast and text size | 9 | | | waiting |
| S5 | M3 | Ship check, with check, build, phone both ways, computer and no debug leftovers | 13 | | | waiting |
