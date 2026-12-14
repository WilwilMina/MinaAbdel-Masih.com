/* Mina's desk setup — the "Loadout" block at the end of the About section.

   Edit the list by hand when the gear changes. `photo` is null until there is
   a real picture of the desk: save one under public/images/ (WebP, about
   800px wide) and put its path here, for example '/images/desk.webp'. Until
   then the page shows a "photo coming soon" frame. */

export const setup = {
  items: [
    { label: 'Laptop',   value: 'ThinkPad P1 Gen 6'      },
    { label: 'Keyboard', value: 'Keychron K4'            },
    { label: 'Mouse',    value: 'Logitech MX Master 3S'  },
  ],
  photo: null,
}
