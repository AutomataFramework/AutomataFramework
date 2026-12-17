# Step 10a-events · Game rules

A game keeps one set of definitions in `createRuleManager<Subject>()` and puts
`createRuleMemory()` in `state.game`. Only the facts and last firing ticks travel in saves.
The manager uses a Registry for names, a Specification for each condition and a Command for each action.

## Writing a rule

List a file under `public/content/` in `automata.json` with kind `rules`. For example,

```json
{
  "format": 1,
  "id": "gates",
  "kind": "rules",
  "rules": [
    {
      "id": "open-gate",
      "trigger": "use",
      "when": [{ "type": "item", "name": "key", "atLeast": 1 }],
      "then": [{ "type": "setFlag", "name": "open", "value": true }]
    }
  ]
}
```

Call `registerTrigger('use')` before adding or firing rules. Repeating the registration is harmless.
An unknown trigger throws so a typo cannot silently disable a rule. A registered trigger can have no rules.
Use `addRule(rule)` or `addRules(arrayOrFile)` for code or loaded content. IDs must be unique across the manager.

- `qualityOf` reads a number or boolean, defaulting to zero. `flagOf` tests for true. Write with
  `setQuality`, `addQuality` and `setFlag`. Addition starts at zero for a flag.
- `itemCountOf` defaults to zero. `addItem` and `removeItem` take whole nonnegative counts, default one.
  Removing more than the player has leaves zero.
- A `quality` checks `is` against `value` with ==, !=, >=, >, <= or <. Equality keeps types distinct.
  Only numbers have an order. A `flag` tests a boolean. An `item` takes inclusive `atLeast` or `atMost` or both.
  Actions use the helper names with `name` and `value`, `by` for addition or `count` for items.
- Register named `custom` hooks with `registerCondition(name, test)` and `registerAction(name, run)`.
  Each receives the event (`memory`, `trigger`, `tick`, optional `subject` and trigger `params`) and the
  hook's own `params` as a second argument. Conditions are pure. Keep hooks deterministic.

## Firing and checking

`fire(memory, trigger, { tick, subject, params, mode })` requires only the tick in its options.
All conditions must pass. More conditions win, then higher `priority` (default zero), then earlier registration.
The default `best` runs the first match. `all` selects matches before actions and runs them in rank order.
The return value lists fired IDs. Each rule runs lower `order` actions first (default zero), ties in array order.

`repeat` defaults to `once`, even at tick zero. `always` runs on every call. `cooldown` runs again when
at least `cooldownTicks` ticks have elapsed. Record the tick before actions and recheck repeat eligibility
after nested calls. The Rules tab under `?debug` reads `firedRules()`, the latest 20 entries in this context,
newest first. Call `clearFiredRules()` in game initialization to start a fresh list.

`automata check` gives a file, line and correction for duplicate IDs within or across files, misplaced files,
missing or stray cooldowns, ordered boolean comparisons, missing or reversed item bounds and empty action lists.
Core owns validation. Tools compare files. New budgets are 450 lines for core/rules and 100 for shell/debug-rows.

## Acceptance

A key opens a gate once through save, load and replay. Code and JSON produce identical state hashes.
Tests cover ranking, tick boundaries, recursive triggers, action order, diagnostics and independent debug histories.
Opening Rules in a playing test game shows the tick, rule ID and trigger. Games without rules retain their hashes.
