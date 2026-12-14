/* Guestbook limits, shared by the form (Guestbook.jsx) and the code that
   reads entries back (lib/guestbook.js). The Apps Script enforces the same
   numbers on its side: keep scripts/guestbook.gs in step when changing one. */

export const MAX_NAME = 40
export const MAX_MESSAGE = 140
// How many approved entries the page shows, newest first.
export const MAX_ENTRIES = 50
