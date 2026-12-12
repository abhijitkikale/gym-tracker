import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { setPersistEnabled, usePersisted } from './persist'

afterEach(() => {
  setPersistEnabled(false)
  localStorage.clear()
})

it('keeps a value across a reload and switches with the key', () => {
  setPersistEnabled(true)
  const a = renderHook(({ k }) => usePersisted<string>(k, ''), { initialProps: { k: 'one' } })
  act(() => a.result.current[1]('typed'))
  a.unmount()
  const b = renderHook(({ k }) => usePersisted<string>(k, ''), { initialProps: { k: 'one' } })
  expect(b.result.current[0]).toBe('typed')
  b.rerender({ k: 'two' })
  expect(b.result.current[0]).toBe('')
  b.rerender({ k: 'one' })
  expect(b.result.current[0]).toBe('typed')
})
