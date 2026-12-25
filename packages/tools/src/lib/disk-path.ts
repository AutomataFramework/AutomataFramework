/** The words, extensions and saved states of a game live beside its public folder. */
export const diskPath = (key: string): string =>
  /^(messages|extensions|tests\/states)\//.test(key) ? key : 'public/' + key
