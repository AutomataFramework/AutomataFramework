# Resume a track in a replay

Use [river-stems](sound-stems.json) with two equal-length recordings of wind and rain.
In a game without a music director, start the track when the player boards the boat.

```ts
playMusic(simulation, 'river-stems', { fadeSeconds: 0 })
```

When the player steps ashore, switch to the wind alone.

```ts
playMusic(simulation, 'harbour-wind', { fadeSeconds: 0 })
```

When the player boards again, resume both recordings.

```ts
playMusic(simulation, 'river-stems', { resume: true, fadeSeconds: 0 })
```

If the player stepped ashore three seconds into a ten-second track, both stems
continue at the three-second mark in the game and in the exported replay.
