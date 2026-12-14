/* The Contact section shows its links (ContactLinks) and the form on first
   render, with no reveal step. Every contact detail comes from the profile
   (data/bio.js), and the form sends through src/lib/contact.js.

   sendContactMessage is mocked, so these tests never touch the Google Apps
   Script endpoint. fetch is also replaced with a promise that never settles,
   as a guard: if the component ever calls fetch directly, nothing leaves the
   machine and the test stalls on "Sending..." instead of passing.

   Fields are found by their `name` attribute in the behaviour tests (those
   names are what the Sheet's columns expect). The labels themselves are
   proven once, with getByLabelText, in the R5/R7 test. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ContactForm from '../../src/components/ContactForm.jsx'
import { axeViolations } from '../helpers/axe.js'

// The mock is created with vi.hoisted rather than imported back from the
// module, so this file only depends on src/lib/contact.js through the
// component under test.
const { sendContactMessage } = vi.hoisted(() => ({ sendContactMessage: vi.fn() }))

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/lib/contact.js', () => ({ sendContactMessage }))

const SENDING = 'Sending...'
const SUCCESS = 'Message sent.'
// The address comes from the profile (the fixture here), not from the component.
const FAILURE = 'Something went wrong — please email me directly at person@test.example.'

const hrefOf = (name) => screen.getByRole('link', { name }).getAttribute('href')
const field = (name) => document.querySelector(`[name="${name}"]`)
const submitButton = () => screen.getByRole('button', { name: 'Send message' })

/* A link that opens in a new tab without leaking window.opener. */
const newTabLink = (name) => {
  const link = screen.getByRole('link', { name })
  expect(link.getAttribute('target')).toBe('_blank')
  expect(link.getAttribute('rel')).toMatch(/\bnoopener\b/)
  expect(link.getAttribute('rel')).toMatch(/\bnoreferrer\b/)
  return link
}

const fillIn = () => {
  fireEvent.change(field('Name'), { target: { value: 'Ada Lovelace' } })
  fireEvent.change(field('Email'), { target: { value: 'ada@test.example' } })
  fireEvent.change(field('Message'), { target: { value: 'Hello from the test.' } })
}

describe('ContactForm — section and contact details', () => {
  beforeEach(() => {
    render(<ContactForm />)
  })

  // Catches the old reveal step, the phone number, a Font Awesome icon or an
  // emoji coming back, or the section losing the tabindex that lets the
  // project window move focus to it.
  it('shows a CONTACT heading, the links and the form at once, with no reveal toggle, phone, icons or emoji', () => {
    const section = document.getElementById('contact')

    expect(section.tagName).toBe('SECTION')
    expect(section.getAttribute('tabindex')).toBe('-1')
    expect(section.querySelector('h2').textContent).toContain('CONTACT')
    expect(section.textContent).not.toMatch(/get in touch|what's next/i)
    expect(field('Message')).not.toBeNull()
    expect(screen.queryByRole('button', { name: /contact me|collapse/i })).toBeNull()
    expect(section.querySelector('[aria-controls="contact-panel"]')).toBeNull()
    expect(section.querySelector('a[href^="tel:"]')).toBeNull()
    expect(section.textContent).not.toMatch(/\d{3}-\d{3}-\d{4}/)
    expect(section.querySelector('i')).toBeNull()
    expect(section.textContent).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  // Catches an address typed into the component instead of read from the
  // profile, a new-tab link that leaks window.opener, an icon-only link with
  // no visible text, or the resume turned back into a download.
  it("links to the profile's email (mailto, address as text) and opens LinkedIn, GitHub and the resume in a new tab", () => {
    expect(hrefOf('person@test.example')).toBe('mailto:person@test.example')

    const expected = [
      [/linkedin/i, 'https://linkedin.example/in/test-person'],
      [/github/i, 'https://github.example/test-person'],
      [/resume/i, '/files/test-resume.pdf'],
    ]
    for (const [name, href] of expected) {
      const link = newTabLink(name)
      expect(link.getAttribute('href')).toBe(href)
      expect(link.textContent.replace('(opens in a new tab)', '').trim()).not.toBe('')
      expect(link.hasAttribute('download')).toBe(false)
    }
  })

  it('R5/R7: Name, Email and Message each have a visible label, an autocomplete hint and a length limit', () => {
    const labelled = (text) => {
      const el = screen.getByLabelText(text)
      const label = el.labels?.[0]
      expect(label?.tagName).toBe('LABEL')
      expect(el.id).toBeTruthy()
      expect(label.htmlFor).toBe(el.id)
      return el
    }

    const name = labelled('Name')
    expect(name.getAttribute('name')).toBe('Name')
    expect(name.getAttribute('autocomplete')).toBe('name')
    expect(name.maxLength).toBe(100)

    const email = labelled('Email')
    expect(email.getAttribute('name')).toBe('Email')
    expect(email.getAttribute('autocomplete')).toBe('email')
    expect(email.maxLength).toBe(254)

    const message = labelled('Message')
    expect(message.tagName).toBe('TEXTAREA')
    expect(message.getAttribute('name')).toBe('Message')
    expect(message.maxLength).toBe(5000)
    expect(message.required).toBe(true)
  })

  // R4/R7: one axe pass over the section (form and ContactLinks) — catches a
  // focusable honeypot inside aria-hidden, a duplicate id or an unnamed control.
  it('R4/R7: the section has no axe violations', async () => {
    expect(await axeViolations(document.getElementById('contact'))).toEqual([])
  })

  it('R4: the Website honeypot is a text field kept out of the tab order, autofill and the accessibility tree', () => {
    const trap = field('Website')

    expect(trap).not.toBeNull()
    expect(trap.type).toBe('text')
    expect(trap.tabIndex).toBe(-1)
    expect(trap.getAttribute('autocomplete')).toBe('off')
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  // Catches Bitwarden or Proton Pass filling the trap: a real visitor's
  // message would then be dropped as spam, with a success message shown.
  it('R4: the honeypot asks Bitwarden and Proton Pass not to fill it', () => {
    const trap = field('Website')

    expect(trap.hasAttribute('data-bwignore')).toBe(true)
    expect(trap.hasAttribute('data-protonpass-ignore')).toBe(true)
  })

  // Catches the section losing its name: screen readers list it as an
  // unnamed region, or not as a landmark at all.
  it('is a region named by its CONTACT heading', () => {
    expect(screen.getByRole('region', { name: 'CONTACT' }).id).toBe('contact')
  })
})

/* A send that takes a long time says so, so a slow connection does not look
   like a frozen form. The fake clock is moved by hand. */
describe('ContactForm — a slow send', () => {
  const SLOW = 'Still sending, one moment...'
  let settle

  beforeEach(() => {
    vi.useFakeTimers()
    sendContactMessage.mockReset()
    sendContactMessage.mockImplementation(
      () => new Promise((resolve, reject) => { settle = { resolve, reject } }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const send = () => {
    render(<ContactForm />)
    fillIn()
    fireEvent.click(submitButton())
  }
  const status = () => screen.getByRole('status').textContent
  const wait = (ms) => act(() => { vi.advanceTimersByTime(ms) })

  // Catches the notice coming too early (every send would flash it) or not
  // at all.
  it('reads "Sending..." for the first 15 seconds, then "Still sending, one moment..."', () => {
    send()

    wait(14_999)
    expect(status()).toBe(SENDING)
    wait(1)
    expect(status()).toBe(SLOW)
  })

  // Catches the notice outliving the send: the visitor would never learn
  // how it ended.
  it.each([
    ['succeeds', SUCCESS, () => settle.resolve()],
    ['fails', FAILURE, () => settle.reject(new Error('Network down.'))],
  ])('replaces the notice when the send then %s', async (_name, expected, finish) => {
    send()
    wait(15_000)

    await act(async () => finish())

    expect(status()).toBe(expected)
  })

  // Catches the timer surviving a quick send: 15 seconds later the notice
  // would overwrite the error, telling the visitor it is still sending.
  it('never shows the notice after a send that failed quickly', async () => {
    send()
    await act(async () => settle.reject(new Error('Network down.')))

    wait(15_000)

    expect(status()).toBe(FAILURE)
  })

  // Catches the timer being left running when the section unmounts.
  it('leaves no timer running when unmounted mid-send', () => {
    send()
    expect(vi.getTimerCount()).toBe(1)

    cleanup()

    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('ContactForm — sending a message', () => {
  beforeEach(() => {
    sendContactMessage.mockReset()
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<ContactForm />)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('R3/R4: sends Name, Email and Message through sendContactMessage, without the Website field', async () => {
    sendContactMessage.mockResolvedValue(undefined)
    const user = userEvent.setup()
    fillIn()

    await user.click(submitButton())

    expect(sendContactMessage).toHaveBeenCalledTimes(1)
    const sent = sendContactMessage.mock.calls[0][0]
    expect(sent).toBeInstanceOf(FormData)
    expect(sent.get('Name')).toBe('Ada Lovelace')
    expect(sent.get('Email')).toBe('ada@test.example')
    expect(sent.get('Message')).toBe('Hello from the test.')
    expect(sent.has('Website')).toBe(false)
  })

  it('R3: on success shows the success text and clears the fields', async () => {
    sendContactMessage.mockResolvedValue(undefined)
    const user = userEvent.setup()
    fillIn()

    await user.click(submitButton())

    expect(await screen.findByText(SUCCESS)).toBeTruthy()
    expect(field('Name').value).toBe('')
    expect(field('Email').value).toBe('')
    expect(field('Message').value).toBe('')
  })

  it('R3: on failure shows the error text and keeps what the visitor typed', async () => {
    sendContactMessage.mockRejectedValue(new Error('Script reported an error.'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    fillIn()

    await user.click(submitButton())

    expect(await screen.findByText(FAILURE)).toBeTruthy()
    expect(field('Name').value).toBe('Ada Lovelace')
    expect(field('Email').value).toBe('ada@test.example')
    expect(field('Message').value).toBe('Hello from the test.')
  })

  it('R4: a filled-in Website honeypot sends nothing but still shows the success text', async () => {
    const user = userEvent.setup()
    fireEvent.change(field('Website'), { target: { value: 'https://spam.example' } })
    fillIn()

    await user.click(submitButton())

    expect(await screen.findByText(SUCCESS)).toBeTruthy()
    expect(sendContactMessage).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('R6: while sending, the status reads "Sending..." and the button is disabled, ignores a second click, and is enabled again after a failure', async () => {
    let fail
    sendContactMessage.mockImplementation(
      () => new Promise((_, reject) => { fail = reject }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const button = submitButton()
    fillIn()

    fireEvent.click(button)
    expect(screen.getByRole('status').textContent).toBe(SENDING)
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
    expect(sendContactMessage).toHaveBeenCalledTimes(1)

    await act(async () => fail(new Error('Network down.')))
    await waitFor(() => expect(button.disabled).toBe(false))
  })

  it('R8: the success text is announced in a status region and stays for at least 6 seconds', async () => {
    vi.useFakeTimers()
    sendContactMessage.mockResolvedValue(undefined)
    fillIn()

    fireEvent.click(submitButton())
    // Let the resolved send settle without moving the clock.
    await act(() => vi.advanceTimersByTimeAsync(0))

    const status = screen.getByRole('status')
    expect(status.textContent).toBe(SUCCESS)

    act(() => {
      vi.advanceTimersByTime(5999)
    })
    expect(status.textContent).toBe(SUCCESS)
  })

  // Catches the error being cleared on a timer, including the stale 6-second
  // timer left over from an earlier success.
  it('R8: an error text stays until the next submit, even with an earlier success timer pending', async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    sendContactMessage
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Network down.'))

    fillIn()
    fireEvent.click(submitButton())
    await act(() => vi.advanceTimersByTimeAsync(0))
    act(() => {
      vi.advanceTimersByTime(3000)
    })

    fillIn()
    fireEvent.click(submitButton())
    await act(() => vi.advanceTimersByTimeAsync(0))
    act(() => {
      vi.advanceTimersByTime(10000)
    })

    expect(screen.getByRole('status').textContent).toBe(FAILURE)
  })
})
