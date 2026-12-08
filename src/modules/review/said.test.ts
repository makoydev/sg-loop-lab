import { describe, expect, it } from 'vitest'
import { nextDay } from '@/lib/dates'
import { localDate, saidOn, toggleSaid } from './said'

describe('said today', () => {
  it('formats the local date, not the UTC one', () => {
    expect(localDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
    expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })

  it('forgets ticks from another day', () => {
    const record = { date: '2026-12-06', ladders: ['patterns/top-k'] }
    expect(saidOn(record, '2026-12-06')).toEqual(['patterns/top-k'])
    expect(saidOn(record, '2026-12-07')).toEqual([])
  })

  it('toggles a ladder on and off for today', () => {
    const on = toggleSaid(null, 'patterns/race', '2026-12-07')
    expect(on).toEqual({ date: '2026-12-07', ladders: ['patterns/race'] })
    expect(toggleSaid(on, 'patterns/race', '2026-12-07').ladders).toEqual([])
  })

  it('starts a fresh day when toggling after midnight', () => {
    const old = { date: '2026-12-06', ladders: ['a', 'b'] }
    expect(toggleSaid(old, 'c', '2026-12-07')).toEqual({ date: '2026-12-07', ladders: ['c'] })
  })

  it('survives a malformed stored value', () => {
    const bad = { date: '2026-12-07', ladders: 'oops' } as unknown as {
      date: string
      ladders: string[]
    }
    expect(saidOn(bad, '2026-12-07')).toEqual([])
  })
})

describe('nextDay', () => {
  it('rolls over months and years', () => {
    expect(nextDay('2026-12-09')).toBe('2026-12-10')
    expect(nextDay('2026-02-28')).toBe('2026-03-01')
    expect(nextDay('2026-12-31')).toBe('2027-01-01')
  })
})
