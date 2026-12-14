/* AboutSection: the "player profile" — portrait, three bio paragraphs, the
   Experience / Academics / Honors lists from data/about.js, and the Loadout
   (desk setup) from data/setup.js, with a placeholder until a setup photo
   exists.

   about.js is real data: the copy is approved, and facts.test.js pins it.
   setup.js is swapped for a fake with distinct values, both to prove the
   Loadout reads the file and to drive the photo / no-photo branch without
   this file breaking the day Mina adds the real setup photo. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import AboutSection from '../../src/components/AboutSection.jsx'
import * as about from '../../src/data/about.js'
import { axeViolations } from '../helpers/axe.js'

const fake = vi.hoisted(() => ({
  setup: {
    items: [
      { label: 'Desk', value: 'Fixture Desk 9000' },
      { label: 'Chair', value: 'Test Chair Mk II' },
    ],
    photo: null,
  },
}))
vi.mock('../../src/data/setup.js', () => fake)

afterEach(() => {
  fake.setup.photo = null
})

const sectionText = () => document.getElementById('about').textContent.replace(/\s+/g, ' ')
const h3 = (name) => screen.getByRole('heading', { level: 3, name: new RegExp(`^${name}$`, 'i') })
const listAfter = (heading) => {
  const list = heading.nextElementSibling
  expect(list?.tagName, `list right after "${heading.textContent}"`).toBe('UL')
  return [...list.children].map((li) => li.textContent.replace(/\s+/g, ' ').trim())
}

describe('AboutSection', () => {
  // Catches the old header, icons, stat cards or copy coming back.
  it('labels the section PLAYER PROFILE / ABOUT and drops the old icons, stat cards and copy', () => {
    const { container } = render(<AboutSection />)

    expect(container.querySelector('section#about')).not.toBeNull()
    expect(screen.getByText('PLAYER PROFILE')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('ABOUT')
    expect(container.querySelector('i')).toBeNull()
    expect(container.querySelector('.about-stat')).toBeNull()
    for (const old of ['Turning Curiosity', 'Open to Opportunities', 'Beyond the Code']) {
      expect(sectionText()).not.toContain(old)
    }
  })

  // Catches the portrait reverting to a hard-coded alt or a wrong path, and a
  // bio paragraph dropped or merged into another.
  it('shows the portrait from about.js and each of the three bio paragraphs in its own paragraph', () => {
    const { container } = render(<AboutSection />)

    const img = container.querySelector('img[src="/images/portrait.webp"]')
    expect(about.photo.alt.trim()).not.toBe('')
    expect(img?.getAttribute('alt')).toBe(about.photo.alt)

    expect(about.paragraphs).toHaveLength(3)
    const shown = [...document.querySelectorAll('#about p')].map((p) => p.textContent.trim())
    expect(about.paragraphs.filter((text) => !shown.includes(text))).toEqual([])
  })

  // Catches a list rendered under the wrong heading, an entry dropped, or an
  // experience entry that shows its org without its detail.
  it('lists experience, academics and honors, each under its own heading', () => {
    render(<AboutSection />)

    const experience = listAfter(h3('Experience'))
    expect(about.experience.map((e) => e.org)).toEqual(['Walgreens', 'Zaki Technology'])
    expect(experience).toHaveLength(2)
    about.experience.forEach((e, i) => {
      expect(experience[i]).toContain(e.org)
      expect(experience[i]).toContain(e.detail)
    })

    expect(listAfter(h3('Academics'))).toEqual(['B.S. Computer Science', 'NC State', 'expected May 2028', 'Business minor'])

    expect(about.honors).toHaveLength(4)
    expect(listAfter(h3('Honors'))).toEqual(about.honors.map((h) => h.text))
  })

  it('shows each loadout item and a coming-soon placeholder while there is no setup photo', () => {
    const { container } = render(<AboutSection />)

    expect(h3('Loadout')).toBeTruthy()
    for (const text of ['Desk', 'Fixture Desk 9000', 'Chair', 'Test Chair Mk II']) {
      expect(sectionText()).toContain(text)
    }
    expect(sectionText()).toContain('PHOTO COMING SOON')
    expect(container.querySelectorAll('img')).toHaveLength(1)
  })

  it('shows the setup photo instead of the placeholder once setup.js has one', () => {
    fake.setup.photo = '/images/fixture-setup.webp'

    const { container } = render(<AboutSection />)

    const img = container.querySelector('img[src="/images/fixture-setup.webp"]')
    expect(img?.getAttribute('alt')?.trim()).toBeTruthy()
    expect(sectionText()).not.toContain('PHOTO COMING SOON')
  })

  it('has no axe violations', async () => {
    const { container } = render(<AboutSection />)

    expect(await axeViolations(container)).toEqual([])
  })
})
