# SwiftShader contention with two browser workers

On 2026-12-22, [main run 51096058096](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51096058096)
ran two browser workers on each four-vCPU Ubuntu runner. Five tests in Looks, Physics and Troupe spent
60.003–60.009 seconds setting up a browser context before their test bodies ran. Five Pose walks hit 150 seconds.
The Vintage lights and shadows courtyard took 60.416 seconds. The 2–3× slowdown seen in shader-heavy journeys
includes time waiting for CPU. The reports do not isolate shader compilation time.

Run those five files and Vintage surfaces with one worker after the other files on their shard. Both Vintage
courtyards also hit 180 seconds with one worker. Lights and shadows reached render 11 of 12. Recheck the
context stalls, walk times and courtyard durations on the next complete main run.

The cache from bcb4c2d1 covered 199 of 333 pairs. The other 134 each weighed 122,756 ms. On shard 5 alone,
camera controls and orbit rendering took about 930 and 986 seconds respectively. The job reached its 40-minute
limit before it could write a report.

The baseline uses 296 pairs from the reports and 25 from completed groups in the shard 5 log, rounded to the
precision of the log. For the six unfinished computer pairs it uses the longest reported time on another profile.
Menus and Online use the previous cache for all three profiles. Replace the two Vintage pairs cut short at
60 seconds with estimates of 232 seconds for lights and shadows and 230 for surfaces. These allow roughly
195 seconds per courtyard plus 35–37 seconds for the other tests. Recorded times replace estimates pair by pair.

Replay the packed shards at baseline speed even when packing with the older cache. With 333 pairs the slowest
shard takes 32.513 minutes with empty or complete timings and 33.386 with the old cache. Keep Presets and Orbit
in the two-worker group to stay within 33.5 minutes.
