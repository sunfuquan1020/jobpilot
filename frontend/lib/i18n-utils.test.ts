import { describe, it, expect } from 'vitest'
import { interpolate } from './i18n-utils'

describe('interpolate', () => {
  it('replaces a single placeholder', () => {
    expect(interpolate('{n} days ago', { n: 3 })).toBe('3 days ago')
  })

  it('replaces ALL occurrences of the same placeholder', () => {
    // The original bug: String.replace only swaps the first match.
    expect(interpolate('{n} items in {n} categories', { n: 5 })).toBe(
      '5 items in 5 categories',
    )
  })

  it('replaces multiple distinct placeholders', () => {
    expect(interpolate('{a} and {b}', { a: 'x', b: 'y' })).toBe('x and y')
  })

  it('coerces numbers to strings', () => {
    expect(interpolate('{n}', { n: 0 })).toBe('0')
  })

  it('returns the template unchanged when no vars are given', () => {
    expect(interpolate('{n} days ago')).toBe('{n} days ago')
  })

  it('leaves unknown placeholders intact', () => {
    expect(interpolate('{a} {b}', { a: '1' })).toBe('1 {b}')
  })

  it('does not treat regex metacharacters in values specially', () => {
    expect(interpolate('{x}', { x: '$&' })).toBe('$&')
  })
})
