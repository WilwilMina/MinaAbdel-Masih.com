/* R3: Font Awesome icons are decoration. Each sits beside visible text or
   inside a control with its own aria-label, so every <i class="fa-..."> must
   be aria-hidden="true" or a screen reader may read out the private-use
   glyph.

   Three components cover both kinds of markup: literal classes
   (ContactForm, ChatWidget) and classes from data (Hero's chips, the chat's
   question icons from data/faq.js). Each is checked closed and opened, since
   opening swaps in icons that were not there before. */
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import Hero from '../../src/components/Hero.jsx'
import ContactForm from '../../src/components/ContactForm.jsx'
import ChatWidget from '../../src/components/ChatWidget.jsx'

/* Class names of every Font Awesome <i> that is not aria-hidden="true". */
function exposedIcons() {
  const icons = [...document.body.querySelectorAll('i[class^="fa-"], i[class*=" fa-"]')]
  expect(icons.length).toBeGreaterThan(5) // guard against a vacuous pass
  return icons.filter((i) => i.getAttribute('aria-hidden') !== 'true').map((i) => i.className)
}

describe('decorative icons', () => {
  it('R3: hides every Font Awesome icon from assistive technology', () => {
    render(<Hero />)
    render(<ContactForm />)
    render(<ChatWidget />)
    expect(exposedIcons()).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: 'Contact Me' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open chat' }))
    expect(exposedIcons()).toEqual([])
  })
})
