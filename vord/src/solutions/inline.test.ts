import { describe, expect, it } from 'vitest'
import { chip, parts, typedMath } from './inline'

describe('inline maths', () => {
  it('splits words from maths', () => {
    expect(parts(`Area ${chip('\\pi r^{2}')} units`)).toEqual([
      { math: false, value: 'Area ' }, { math: true, value: '\\pi r^{2}' }, { math: false, value: ' units' },
    ])
  })

  it('turns typed powers and subscripts into maths', () => {
    expect(typedMath('x^2')).toBe('x^2')
    expect(typedMath('a_n+a_(n+1)')).toBe('a_n+a_{n+1}')
    expect(typedMath('2x^10=y')).toBe('2x^{10}=y')
  })

  it('leaves ordinary words alone', () => {
    for (const word of ['hello', 'my_variable', 'x^', '_', '^_^']) expect(typedMath(word)).toBeNull()
  })
})
