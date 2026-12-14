/* R3: Font Awesome icons are decoration. Each sits beside visible text or
   inside a control with its own aria-label, so every <i class="fa-..."> must
   be aria-hidden="true" or a screen reader may read out the private-use
   glyph.

   The open chat window covers both kinds of markup: literal classes (header,
   minimize, avatars, "Ask other questions") and classes from data (the
   question icons from data/faq.js). It is opened through the chat-UI store;
   the launcher shown while closed has no Font Awesome icon (ChatWidget's own
   test pins that). Contact, the footer and the hero
   have no icons any more; their own tests pin that. */
import { afterEach, describe, expect, it } from 'vitest'
import { act, render } from '@testing-library/react'
import ChatWidget from '../../src/components/ChatWidget.jsx'
import { closeChat, openChat } from '../../src/lib/chatUi.js'

afterEach(() => {
  act(() => closeChat())
})

/* Class names of every Font Awesome <i> that is not aria-hidden="true".
   `atLeast` guards against a vacuous pass when the icons are not there. */
function exposedIcons(atLeast) {
  const icons = [...document.body.querySelectorAll('i[class^="fa-"], i[class*=" fa-"]')]
  expect(icons.length).toBeGreaterThanOrEqual(atLeast)
  return icons.filter((i) => i.getAttribute('aria-hidden') !== 'true').map((i) => i.className)
}

describe('decorative icons', () => {
  it('R3: hides every Font Awesome icon in the open chat window from assistive technology', () => {
    render(<ChatWidget />)

    act(() => openChat())

    // Four literal icons (header avatar, minimize, the intro's avatar, "Ask
    // other questions"), so at least five means a data-driven one is counted.
    expect(exposedIcons(5)).toEqual([])
  })
})
