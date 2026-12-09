# @automataframework/tools

The `automata` command: `automata check` looks for mistakes in a game and says how to fix each one, and `automata
link` puts the game on a link anyone can open. Formats may change.

## Adding a language

The framework speaks six languages: English (`en`), Spanish (`es`), Portuguese (`pt`), Japanese (`ja`), Chinese in
simplified letters (`zh`) and Korean (`ko`). To add one to a game:

1. List it in `public/automata.json`: `"languages": ["en", "ja"]`.
2. Add `messages/<language>.json` with the game's own words in it, the same names as `messages/en.json`:
   `messages/ja.json` holds `{ "howToPlay": "白い四角を黄色い四角まで、3回動かそう。" }`.

Then run `automata check`. It names a words file that is missing, and a word missing from one. The menus' words and
the letters (Noto Sans) come with the framework, so nothing else is needed.
