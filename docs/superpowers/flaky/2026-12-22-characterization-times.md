# Characterization timings run alone

The browser test in `shell/tests/journeys/characterization.spec.ts` measures elapsed time.
A second worker would compete for the CPU and the software renderer during those samples.
Run the file alone while it records timings. The report keeps the middle of five runs for each game.
A single CI measurement is informational. Compare changes on the same machine under Spec A §10.1.
