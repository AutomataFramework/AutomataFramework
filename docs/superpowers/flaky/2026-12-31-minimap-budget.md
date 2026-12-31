# Run the minimap budget alone

A second worker can delay the browser between timer reads. Run
`shell/tests/journeys/ui-v2-minimap.spec.ts` alone while it measures 50 fresh path builds and
50 mounted updates on an 8,192-point floor. The medians cover script and DOM updates.
Measure frame time separately on the target device.
