/* Proves the axe helper can both pass and fail, so a green result from it
   means something. */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { axeViolations } from './axe.js'

describe('axeViolations', () => {
  it('reports nothing for accessible markup', async () => {
    const { container } = render(
      <form>
        <label htmlFor="who">Your name</label>
        <input id="who" type="text" />
        <button type="submit">Send</button>
      </form>
    )

    expect(await axeViolations(container)).toEqual([])
  })

  /* Note the input has no placeholder either: axe accepts a placeholder as an
     accessible name, so a placeholder-only field passes this check. Whether a
     field has a real, visible label is tested with getByLabelText instead. */
  it('names the rule and the element when an input has no label', async () => {
    const { container } = render(<input type="text" />)

    const violations = await axeViolations(container)
    expect(violations).toHaveLength(1)
    expect(violations[0]).toMatch(/^label: /)
    expect(violations[0]).toContain('input')
  })
})
