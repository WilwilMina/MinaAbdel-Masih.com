/*
  usePrefersReducedMotion — true while the visitor's OS/browser asks for
  reduced motion ("(prefers-reduced-motion: reduce)"), and re-renders the
  caller when they change that setting with the page open.
  No arguments. Returns a boolean.
  Built on lib/useMediaQuery.js: where window.matchMedia does not exist (old
  browsers, jsdom) it reports false and never throws.
*/
import { useMediaQuery } from './useMediaQuery.js'

export function usePrefersReducedMotion() {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}
