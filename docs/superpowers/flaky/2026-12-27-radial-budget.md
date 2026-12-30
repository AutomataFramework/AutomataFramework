# Run the 2D lighting budget alone

A second worker competes for the processor and GPU during measurement and the repeated lighting passes.
Chromium runs the spec once on the computer profile, which checks all six viewport sizes.
CI measures 90 frames to keep SwiftShader within the timeout. Frames 61 through 90 check for allocations
after the baseline at frame 60. Local runs and the budget page still measure 600 frames.
Run `2d/tests/features/run/radial-budget.spec.ts` alone while it records times. The checks cover counts and allocations.
Frame times are observations for the named device and browser. Emulated runs cannot certify a phone.
