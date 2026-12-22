# SwiftShader contention with two browser workers

On 2026-12-22, [main run 51096058096](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51096058096)
ran two browser workers on each four-vCPU Ubuntu runner. Five tests in Looks, Physics and Troupe spent
60.003–60.009 seconds setting up a browser context before their test bodies ran. Five Pose walks hit 150 seconds.
The Vintage lights and shadows courtyard took 60.416 seconds. The 2–3× slowdown seen in shader-heavy journeys
includes time waiting for CPU. The reports do not isolate shader compilation time.

Run those five files with one worker after the other files on their shard. Recheck the context stalls and walk
times on the next complete main run before removing any of them from the isolation list.

The cache from bcb4c2d1 covered 199 of 333 pairs. The other 134 each weighed 122,756 ms. On shard 5 alone,
camera controls and orbit rendering took about 930 and 986 seconds respectively. The job reached its 40-minute
limit before it could write a report.

The baseline uses 296 pairs from the reports and 25 from completed groups in the shard 5 log, rounded to the
precision of the log. For the six unfinished computer pairs it uses the longest reported time on another profile.
Menus and Online use the previous cache for all three profiles. Recorded times replace these estimates pair by
pair. A timeout measures only work up to the cutoff, so check the estimates against the next complete run.
