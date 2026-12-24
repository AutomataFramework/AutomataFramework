/** Every JSON file that Git keeps, by its path from the repository's root. */
export const tracked = Bun.spawnSync(['git', 'ls-files', '--', '*.json']).stdout.toString().trim().split('\n')
