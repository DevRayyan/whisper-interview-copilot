import { describe, expect, it } from 'vitest'
import { parseRoute } from './route'

describe('parseRoute', () => {
  it('reads known pages', () => {
    expect(parseRoute('#/login')).toEqual({ name: 'auth', mode: 'login' })
    expect(parseRoute('#/register')).toEqual({ name: 'auth', mode: 'register' })
    expect(parseRoute('#/app')).toEqual({ name: 'dashboard' })
    expect(parseRoute('#/interview/12')).toEqual({ name: 'live', id: 12 })
  })
  it('falls back to home', () => {
    expect(parseRoute('')).toEqual({ name: 'home' })
    expect(parseRoute('#/interview/abc')).toEqual({ name: 'home' })
    expect(parseRoute('#/nope')).toEqual({ name: 'home' })
  })
})
