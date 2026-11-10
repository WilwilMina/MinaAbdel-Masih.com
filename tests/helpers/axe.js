/* Accessibility check for component tests, using axe-core directly.

     const { container } = render(<Thing />)
     expect(await axeViolations(container)).toEqual([])

   Returns one readable line per violation, so a failure says what is wrong.

   Two rules are switched off because they cannot give a true answer here:
     color-contrast  jsdom does not compute rendered colours. Contrast is
                     checked in a real browser instead (see e2e/).
     region          wants every element inside a landmark, which a single
                     component rendered on its own never is. */
import axe from 'axe-core'

export async function axeViolations(container) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: false },
    },
  })

  return results.violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`
  )
}
