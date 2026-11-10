/* The chat widget's canned questions and answers come from data/faq.js, and
   its "something went wrong" fallback gives the profile's email.

   fetch is replaced in the one test that needs it, so nothing here reaches
   /api/chat or Gemini. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import ChatWidget from '../../src/components/ChatWidget.jsx'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/data/faq.js', () => ({
  questions: [{ key: 'colour', text: 'What is the test colour?', icon: 'fa-user' }],
  answers: { colour: 'The test colour is teal.' },
}))

const openChat = () => fireEvent.click(screen.getByRole('button', { name: 'Open chat' }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ChatWidget', () => {
  it('answers a canned question from the FAQ data once the typing pause ends', () => {
    vi.useFakeTimers()
    render(<ChatWidget />)
    openChat()

    fireEvent.click(screen.getByRole('button', { name: 'What is the test colour?' }))
    expect(screen.queryByText('The test colour is teal.')).toBeNull()

    act(() => {
      vi.runAllTimers()
    })
    expect(screen.getByText('The test colour is teal.')).toBeTruthy()
  })

  it("gives the profile's email when a typed question cannot be answered", async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down.')))
    render(<ChatWidget />)
    openChat()

    fireEvent.click(screen.getByRole('button', { name: 'Ask other questions' }))
    fireEvent.change(screen.getByLabelText('Ask a question about Mina'), {
      target: { value: 'Anyone there?' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText(/person@test\.example/)).toBeTruthy()
  })
})
