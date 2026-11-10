/* Runs before every test file: unmount whatever the previous test rendered,
   so one test's DOM never leaks into the next. */
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(cleanup)
