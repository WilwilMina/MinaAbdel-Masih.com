/*
  make-favicons — draws the pixel "MA" monogram and writes the four icon
  files the site serves:

    public/favicon.ico            16, 32 and 48 px (Google's crawler reads this)
    public/favicon.png            64 px
    public/icon-192.png           192 px
    public/apple-touch-icon.png   180 px

  Run it with `node scripts/make-favicons.mjs` after changing the artwork or
  the colours below. It uses only Node's built-in modules, so there is no
  image library to install.

  The nav's CRT-monitor logo turns to mud at 16 px, which is why the favicon
  is this simpler mark: phosphor green on the page's near-black.
*/
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

// Keep in step with --bg and --green in src/tokens.css.
const BG = [0x0a, 0x0d, 0x0b]
const FG = [0x8d, 0xf5, 0xa6]

// 11 x 5 grid: "M", one empty column, "A". X is a lit pixel.
const ART = [
  'X...X..XXX.',
  'XX.XX.X...X',
  'X.X.X.XXXXX',
  'X...X.X...X',
  'X...X.X...X',
]
const COLS = ART[0].length
const ROWS = ART.length

/* An opaque RGB bitmap of the mark, centred on a `size` px square. Each art
   pixel becomes a whole number of real pixels, so edges stay sharp. */
function draw(size) {
  const unit = Math.max(1, Math.floor((size * 0.8) / COLS))
  const left = Math.floor((size - COLS * unit) / 2)
  const top = Math.floor((size - ROWS * unit) / 2)
  const rgb = Buffer.alloc(size * size * 3)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = Math.floor((x - left) / unit)
      const row = Math.floor((y - top) / unit)
      const lit = row >= 0 && row < ROWS && col >= 0 && col < COLS && ART[row][col] === 'X'
      rgb.set(lit ? FG : BG, (y * size + x) * 3)
    }
  }
  return rgb
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function png(size) {
  const rgb = draw(size)
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bit depth
  header[9] = 2 // colour type: RGB, no alpha
  // Each row is prefixed with filter byte 0 ("none").
  const stride = size * 3
  const rows = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    rgb.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/* An .ico is a small directory followed by the images; each image here is a
   complete PNG, which every current browser and Google's crawler accept. */
function ico(sizes) {
  const images = sizes.map(png)
  const dir = Buffer.alloc(6 + 16 * sizes.length)
  dir.writeUInt16LE(1, 2) // type: icon
  dir.writeUInt16LE(sizes.length, 4)
  let offset = dir.length
  sizes.forEach((size, i) => {
    const entry = 6 + 16 * i
    dir[entry] = size
    dir[entry + 1] = size
    dir.writeUInt16LE(1, entry + 4) // colour planes
    dir.writeUInt16LE(24, entry + 6) // bits per pixel
    dir.writeUInt32LE(images[i].length, entry + 8)
    dir.writeUInt32LE(offset, entry + 12)
    offset += images[i].length
  })
  return Buffer.concat([dir, ...images])
}

const files = {
  'favicon.ico': ico([16, 32, 48]),
  'favicon.png': png(64),
  'icon-192.png': png(192),
  'apple-touch-icon.png': png(180),
}

for (const [name, data] of Object.entries(files)) {
  writeFileSync(join(PUBLIC, name), data)
  console.log(`${name}  ${data.length} bytes`)
}
