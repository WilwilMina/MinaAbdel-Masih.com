/* QuoteBox: the Alan Kay quote from data/quote.js, marked up as a figure with
   a blockquote and a caption. Any decorative arrow must be aria-hidden, so the
   text a screen reader gets is the quote and the author and nothing else. */
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import QuoteBox from '../../src/components/QuoteBox.jsx'
import { axeViolations } from '../helpers/axe.js'

/* Text left once aria-hidden subtrees are removed, whitespace collapsed. */
function exposedText(el) {
  const copy = el.cloneNode(true)
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
  return copy.textContent.replace(/\s+/g, ' ').trim()
}

describe('QuoteBox', () => {
  it('shows the quote in a blockquote inside a figure', () => {
    render(<QuoteBox />)

    const quote = screen.getByRole('figure').querySelector('blockquote')
    expect(quote).not.toBeNull()
    expect(exposedText(quote)).toMatch(/^["“]?The best way to predict the future is to invent it\.["”]?$/)
  })

  it("credits Alan Kay in the figure's caption", () => {
    render(<QuoteBox />)

    const caption = screen.getByRole('figure').querySelector('figcaption')
    expect(caption).not.toBeNull()
    expect(exposedText(caption)).toMatch(/^[—–-]?\s*Alan Kay$/)
  })

  it('has no axe violations', async () => {
    const { container } = render(<QuoteBox />)

    expect(await axeViolations(container)).toEqual([])
  })
})
