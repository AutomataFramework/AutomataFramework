# A gamepad tap can leave the Join screen waiting

[Run 51621496161, browser 3 of 10](https://github.com/AutomataFramework/AutomataFramework/actions/runs/51621496161/job/159558325809)
on `a11fdec6` timed out on Join in the tablet journey for seated gamepad controls.
The report recorded the screen but omitted the seats and input timings.

The shell polls gamepads once per draw. A seated player releases A to toggle readiness.
Holding A for 400 ms gives up the seat. The test helper released A on the next animation
frame, so the interval between polls determined what the game saw.

## Reproduction in tablet WebKit

With **Back** focused, Space readied the keyboard player without activating **Back**.
Two temporary changes to the second gamepad tap reproduced a stalled Join screen independently.

- Releasing A before the game polled it left the status at **1 of 2 ready**.
- Blocking the page for 450 ms after the press reached the game left only the keyboard player.
  The status changed to **Needs 2 players to start**.

The CI report cannot distinguish these cases. With the page clock paused, the helper now advances
32 ms with the button down and 32 ms with it up. Both probes reached Play. The journey checks
the gamepad seat, the ready count after Space, and the countdown before it waits for Play.
