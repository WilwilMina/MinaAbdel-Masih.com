/* Mina's desk setup — the "Loadout" block at the end of the About section.
   The chat reads the list too (lib/systemPrompt.js and lib/localAnswers.js).

   Edit the list by hand when the gear changes. `photo` is null until there is
   a real picture of the desk: save one under public/images/ (WebP, about
   800px wide) and put its path here, written the same way as the photo path
   in about.js. Until then the page shows a "photo coming soon" frame.
   (Do not write an example path in this comment: the asset checker reads
   comments too and would report the made-up file as missing.) */

export const setup = {
  items: [
    { label: 'Laptop',   value: 'ThinkPad P1 Gen 6'      },
    { label: 'Keyboard', value: 'Keychron K4'            },
    { label: 'Mouse',    value: 'Logitech MX Master 3S'  },
  ],
  photo: null,
}
