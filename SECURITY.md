# Reporting a vulnerability

[Open a private security advisory](https://github.com/AutomataFramework/AutomataFramework/security/advisories/new)
or email [hello@automataframework.com](mailto:hello@automataframework.com) if you cannot use GitHub.
Include the affected version or commit, steps to reproduce and the impact. Remove secrets and personal
data. Keep the report out of public issues and replays until a fix is available.

## Supported versions

Report issues against the current main branch and the latest preview. Older previews receive fixes
through upgrades to the current preview.

## Development access

`Remote` lets development tools inspect a running game, control time and edit content.
Only enable it during development. Keep writes disabled unless needed, restrict trusted origins and
keep session tokens private. The starter gates development modules on `import.meta.env.DEV`
so production builds drop the bridge. Shipping it would give a connected tool control over a player's game.
