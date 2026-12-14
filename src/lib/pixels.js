/*
  pixels — turns pixel art written as rows of text into SVG rectangles.
  Used by Logo.jsx, PixelIcon.jsx and CivicDriveBy.jsx so each drawing can be read (and edited)
  as a picture in the source: "X" is a filled pixel, anything else is empty.

  toRects(rows, col, row) returns one { x, y, width } per horizontal run of
  filled pixels, each one pixel tall, offset by (col, row). A few dozen rects
  instead of one per pixel.
*/
export function toRects(rows, col = 0, row = 0) {
  return rows.flatMap((line, y) =>
    [...line.matchAll(/X+/g)].map((run) => ({
      x: col + run.index,
      y: row + y,
      width: run[0].length,
    }))
  )
}
