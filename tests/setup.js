/* Runs before every test file: unmount whatever the previous test rendered,
   so one test's DOM never leaks into the next. */
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(cleanup)

/* No test may reach the network. A test that needs fetch stubs it
   (vi.stubGlobal); one that forgets gets this rejection instead of a real
   request to Google or the live site. */
globalThis.fetch = () =>
  Promise.reject(new Error('No network in tests: stub fetch in this test.'))
