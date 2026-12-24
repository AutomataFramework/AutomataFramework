/** Whether the page comes from the development server, whose plugin puts this mark in it. No build has the mark. */
export const inDevelopment = () => document.querySelector('meta[name="automata-dev"]') !== null
/** Whether the device's first way of input is touch. */
export const touchFirst = () => globalThis.matchMedia?.('(pointer: coarse)').matches === true

/** The tags in `overrides` that only the open page can know, in the order that they apply. */
export const pageTags = () => [...(touchFirst() ? ['touch'] : []), ...(inDevelopment() ? ['debug'] : [])]
