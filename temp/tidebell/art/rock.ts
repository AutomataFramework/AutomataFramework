// How the tiles of a rock sheet are numbered.
/** Each shape of rock has this many looks. */
export const looks = 4
/** Rock tiles are numbered by their open sides: 1 up, 2 right, 4 down, 8 left, and by look. */
export const rockTile = (open: number, look: number) => 1 + open * looks + look
export const ledgeTile = 1 + 16 * looks
export const tileCount = ledgeTile + looks
