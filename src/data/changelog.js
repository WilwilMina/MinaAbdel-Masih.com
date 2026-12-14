/* The site's version history, newest first. Shown by PatchNotes.jsx.

   Each entry: `version`, `date` (free text; leave it null until it is known
   and the page shows the version alone), and `notes`, the short list of
   what changed. A note is a string, or { text, needs: 'guestbook' } for a
   line that should only show while the guestbook is switched on. */

export const changelog = [
  {
    version: 'v2.0',
    date: 'Dec 2026',
    notes: [
      'Retro redesign',
      'terminal mode',
      'project achievements',
      { text: 'guestbook', needs: 'guestbook' },
      // The one clue every visitor sees that the easter eggs exist. It says
      // how many, never what they are.
      '2 secrets hidden',
    ],
  },
  {
    version: 'v1.0',
    // TODO (Mina): the date of the first launch, e.g. 'Aug 2026'.
    date: null,
    notes: ['First launch', 'React + Vite'],
  },
]
