/*
  icons — Font Awesome, self-hosted from the npm package (no third-party
  script). Only the core, solid and brands styles are imported, since those
  are the only icon families the site uses.

  This file exists so main.jsx can load it with a dynamic import(). That puts
  these styles (about 22 kB compressed) in their own file, fetched after the
  page has rendered, instead of in the stylesheet that blocks first paint.
  Icons therefore appear a moment after the text — the same as with the
  Font Awesome kit this replaces, which also delivered its styles late.

  To use an icon from another family (for example "regular"), add its
  stylesheet here.
*/
import '@fortawesome/fontawesome-free/css/fontawesome.min.css'
import '@fortawesome/fontawesome-free/css/solid.min.css'
import '@fortawesome/fontawesome-free/css/brands.min.css'
