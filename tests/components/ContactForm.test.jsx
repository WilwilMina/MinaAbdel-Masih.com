/* Once "Contact Me" is clicked, every contact detail shown comes from the
   profile (data/bio.js), and the form sends through src/lib/contact.js.

   sendContactMessage is mocked, so these tests never touch the Google Apps
   Script endpoint. fetch is also replaced with a promise that never settles,
   as a guard: if the component ever calls fetch directly, nothing leaves the
   machine and the test stalls on "Sending..." instead of passing.

   Fields are found by their `name` attribute in the behaviour tests (those
   names are what the Sheet's columns expect). The labels themselves are
   proven once, with getByLabelText, in the R5/R7 test. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ContactForm from '../../src/components/ContactForm.jsx'
import { axeViolations } from '../helpers/axe.js'

// The mock is created with vi.hoisted rather than imported back from the
// module, so this file only depends on src/lib/contact.js through the
// component under test.
const { sendContactMessage } = vi.hoisted(() => ({ sendContactMessage: vi.fn() }))

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/lib/contact.js', () => ({ sendContactMessage }))

const SUCCESS = 'Message sent successfully ✅'
const FAILURE = 'Something went wrong — please email me directly.'

const hrefOf = (name) => screen.getByRole('link', { name }).getAttribute('href')
const field = (name) => document.querySelector(`[name="${name}"]`)
const submitButton = () => screen.getByRole('button', { name: /send message/i })

const reveal = () => fireEvent.click(screen.getByRole('button', { name: 'Contact Me' }))

const fillIn = () => {
  fireEvent.change(field('Name'), { target: { value: 'Ada Lovelace' } })
  fireEvent.change(field('Email'), { target: { value: 'ada@test.example' } })
  fireEvent.change(field('Message'), { target: { value: 'Hello from the test.' } })
}

describe('ContactForm — revealed contact details', () => {
  beforeEach(() => {
    render(<ContactForm />)
    reveal()
  })

  it("shows the profile's email as a mailto link", () => {
    expect(hrefOf('person@test.example')).toBe('mailto:person@test.example')
  })

  // R10: US number, so +1 then the ten digits; the visible text keeps the dashes.
  it("R10: shows the profile's phone as a tel:+1 link, with the dashed number as its text", () => {
    expect(hrefOf('555-010-0199')).toBe('tel:+15550100199')
  })

  it("links to the profile's LinkedIn", () => {
    expect(hrefOf('LinkedIn')).toBe('https://linkedin.example/in/test-person')
  })

  it("links to the profile's GitHub", () => {
    expect(hrefOf('GitHub')).toBe('https://github.example/test-person')
  })

  it("offers the profile's resume as a download", () => {
    const link = screen.getByRole('link', { name: 'Download Resume' })
    expect(link.getAttribute('href')).toBe('/files/test-resume.pdf')
    expect(link.hasAttribute('download')).toBe(true)
  })

  it('R9: the toggle names the region it revealed in aria-controls', () => {
    const toggle = screen.getByRole('button', { expanded: true })
    const id = toggle.getAttribute('aria-controls')

    expect(id).toBeTruthy()
    const region = document.getElementById(id)
    expect(region).not.toBeNull()
    expect(region.contains(field('Message'))).toBe(true)
    expect(region.contains(screen.getByRole('link', { name: 'person@test.example' }))).toBe(true)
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

  // R4/R7/R9: one axe pass over the revealed section — catches a focusable
  // honeypot inside aria-hidden, a duplicate id or an unnamed control.
  it('R4/R7/R9: the revealed section has no axe violations', async () => {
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
})

describe('ContactForm — sending a message', () => {
  beforeEach(() => {
    sendContactMessage.mockReset()
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<ContactForm />)
    reveal()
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

  it('R6: the submit button is disabled while sending, ignores a second click, and is enabled again after a failure', async () => {
    let fail
    sendContactMessage.mockImplementation(
      () => new Promise((_, reject) => { fail = reject }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const button = submitButton()
    fillIn()

    fireEvent.click(button)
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
    expect(status.textContent).toContain(SUCCESS)

    act(() => {
      vi.advanceTimersByTime(5999)
    })
    expect(status.textContent).toContain(SUCCESS)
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
