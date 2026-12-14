// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* Runs against the real data/faq.js. A question whose key has no answer would
   make the chat reply with an empty line. */
import { describe, expect, it } from 'vitest'
import { questions, answers } from '../../src/data/faq.js'

describe('faq', () => {
  it('has a non-empty answer for every question the widget offers', () => {
    const unanswered = questions
      .filter((q) => typeof answers[q.key] !== 'string' || answers[q.key].trim() === '')
      .map((q) => q.key)

    expect(questions.length).toBeGreaterThan(0)
    expect(unanswered).toEqual([])
  })
})
