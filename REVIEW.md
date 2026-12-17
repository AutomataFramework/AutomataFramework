# Review

Read the base branch’s guidance. Compare the diff with the requested result. Trace callers and failure paths.
Give the location, consequence and reproduction for each blocker. Separate optional suggestions and recheck fixes.

- Check public text and logs for sensitive data. Protect commit identity, permissions, preview access and release
  boundaries. Verify the fast PR gate rejects failed, cancelled or missing checks. Check identity and privacy on edits.
  Each push to main runs the full browser and game suites once. Only passing commits may publish npm previews.
- Confirm a regression would fail a test. Check the feature map, line budgets, template readers (including tools tests
  and the budget script), and licenses. Art stays GPL-3.0-or-later and other packages stay MIT.
- Local testing is authorized. Play changed journeys on small phone, tablet and computer, including WebKit. Try leaving mid-request, slow or
  failed connections and creating, reading, editing and deleting user content. Check saves, reload and deterministic
  replay through code and JSON. Keep the runtime independent of editors.
- Compare each changed screen with the approved mockup on the protected preview. Missing, added or reshaped elements
  and differences over 8 px need correction or approval. Minor spacing and one extra or fewer whole line are nits.
  Measure contrast, clipping and overlap. Use plain words, one main action and obvious controls.
- Test shell screens and both answers to questions inside a real example’s 212 px game box at 640 × 360, in English
  and Spanish, with Normal and Bigger text 2 and dyslexia letters. Check every clipping boundary and whole words.
- Check touch first, gamepad, keyboard with visible focus, mouse and trackpad. Release keys and buttons before waits
  unless testing repeat. Target 60 fps and keep at least 30 fps.
