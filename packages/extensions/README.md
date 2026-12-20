# @automataframework/extensions

This workspace package reserves one entry per game extension. The entries currently
provide names only. Gameplay code and checks still live in core.

Import a single descriptor from its subpath, for example
`import { life } from '@automataframework/extensions/life'`. The package has no root
entry. The `/catalog` entry lists all descriptors for tools that run in Node.
Headless entries work without the shell. The `/ui/*` paths are reserved for future
shell components.
