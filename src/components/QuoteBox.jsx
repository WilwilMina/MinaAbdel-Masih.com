/*
  QuoteBox — the quote under the hero, drawn as an RPG dialog box: a bordered
  panel with the speaker's name on a tab over the top border and a small
  arrow in the corner.
  The arrow blinks a few times when the box scrolls into view, then holds
  still, so nothing on the page flashes indefinitely. Under reduced motion it
  never blinks.
  The quote and its author come from data/quote.js. No props.
*/
import { useEffect, useRef, useState } from 'react'
import PixelIcon from './PixelIcon.jsx'
import { quote } from '../data/quote.js'
import './QuoteBox.css'

function QuoteBox() {
  const boxRef = useRef(null)
  const [seen, setSeen] = useState(false)

  // Start the blink the first time the box is on screen, then stop watching.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true)
          observer.disconnect()
        }
      },
      { threshold: 0.9 }
    )
    observer.observe(boxRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="quote-wrap" id="quote">
      <figure className="quote-box" ref={boxRef}>
        <figcaption className="quote-tab">{quote.author}</figcaption>
        <blockquote className="quote-text">“{quote.text}”</blockquote>
        <PixelIcon name="down" className={`quote-next${seen ? ' quote-next--blink' : ''}`} />
      </figure>
    </div>
  )
}

export default QuoteBox
