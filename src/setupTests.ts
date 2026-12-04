import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// Full-suite load makes jsdom slow; the 1s default for findBy*/waitFor flakes.
configure({ asyncUtilTimeout: 5000 })
