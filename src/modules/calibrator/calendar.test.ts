import { describe, expect, it } from 'vitest'
import {
  buildIcs,
  escapeText,
  chunkHours,
  fold,
  MAX_SESSION_HOURS,
  planDates,
  planSessions,
} from './calendar'
import { allocateHours, ARCHETYPES, type RoundId } from './data'

const regional = ARCHETYPES[0]!

describe('chunkHours', () => {
  it('cuts into near-equal half-hour sessions under the cap', () => {
    expect(chunkHours(0)).toEqual([])
    expect(chunkHours(0.5)).toEqual([0.5])
    expect(chunkHours(1.5)).toEqual([1.5])
    expect(chunkHours(2)).toEqual([1, 1])
    expect(chunkHours(4)).toEqual([1.5, 1.5, 1])
  })
})

describe('planSessions', () => {
  for (const archetype of ARCHETYPES) {
    for (const hours of [3, 8, 12.5, 20]) {
      for (const days of [5, 7]) {
        it(`${archetype.id}, ${hours} h over ${days} days keeps every hour`, () => {
          const split = allocateHours(archetype.weights, hours)
          const sessions = planSessions(split, days)
          const total = sessions.reduce((a, s) => a + s.hours, 0)
          expect(total).toBeCloseTo(hours)
          for (const s of sessions) {
            expect(s.hours).toBeGreaterThan(0)
            expect(s.hours).toBeLessThanOrEqual(MAX_SESSION_HOURS)
            expect(s.day).toBeGreaterThanOrEqual(0)
            expect(s.day).toBeLessThan(days)
          }
          const loads = Array.from({ length: days }, (_, d) =>
            sessions.filter((s) => s.day === d).reduce((a, s) => a + s.hours, 0),
          )
          expect(Math.max(...loads) - Math.min(...loads)).toBeLessThanOrEqual(MAX_SESSION_HOURS)
        })
      }
    }
  }

  it('does not repeat a round on one day when there is room', () => {
    const sessions = planSessions(allocateHours(regional.weights, 8), 7)
    const seen = new Set(sessions.map((s) => `${s.day}:${s.round}`))
    expect(seen.size).toBe(sessions.length)
  })

  it('stacks a day’s sessions back to back', () => {
    const sessions = planSessions(allocateHours(regional.weights, 20), 5)
    for (let d = 0; d < 5; d++) {
      let t = 0
      for (const s of sessions.filter((x) => x.day === d)) {
        expect(s.offset).toBe(t)
        t += s.hours
      }
    }
  })

  it('returns nothing for no days', () => {
    const split = { dsa: 1, ai: 1, classic: 1, agentic: 1, lead: 1 } as Record<RoundId, number>
    expect(planSessions(split, 0)).toEqual([])
  })
})

describe('planDates', () => {
  it('counts consecutive days, across a month end', () => {
    expect(planDates('2026-12-30', 3, false)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })

  it('skips weekends when asked', () => {
    // 2026-12-11 is a Friday.
    expect(planDates('2026-12-11', 3, true)).toEqual(['2026-12-11', '2026-12-14', '2026-12-15'])
  })

  it('returns nothing for a bad date', () => {
    expect(planDates('', 5, false)).toEqual([])
  })
})

describe('fold', () => {
  it('leaves short lines and folds long ones at 75 octets', () => {
    expect(fold('SUMMARY:short')).toBe('SUMMARY:short')
    const long = 'DESCRIPTION:' + 'x'.repeat(200)
    const lines = fold(long).split('\r\n')
    expect(lines.length).toBeGreaterThan(2)
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    expect(lines.map((l, i) => (i ? l.slice(1) : l)).join('')).toBe(long)
  })

  it('never splits a multi-byte character', () => {
    const lines = fold('SUMMARY:' + '’'.repeat(60)).split('\r\n')
    for (const l of lines) expect(l).not.toContain('\uFFFD')
    expect(lines.map((l, i) => (i ? l.slice(1) : l)).join('')).toBe('SUMMARY:' + '’'.repeat(60))
  })
})

describe('buildIcs', () => {
  const split = allocateHours(regional.weights, 8)
  const sessions = planSessions(split, 7)
  const ics = buildIcs({
    sessions,
    dates: planDates('2026-12-10', 7, false),
    time: '23:00',
    archetype: regional.name,
    baseUrl: 'https://example.test/app/#',
    now: new Date('2026-12-09T08:00:00Z'),
  })

  it('is a calendar with one event per session and CRLF line ends', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(sessions.length)
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/)
    expect(ics).toContain('DTSTAMP:20261209T080000Z')
  })

  it('writes floating local times and rolls past midnight', () => {
    expect(ics).toContain('DTSTART:20261210T230000')
    expect(ics).not.toMatch(/DTSTART:\d{8}T\d{6}Z/)
    // A late start with a long session ends the next morning.
    const late = buildIcs({
      sessions: [{ day: 0, round: 'dsa', hours: 1.5, offset: 0 }],
      dates: ['2026-12-31'],
      time: '23:30',
      archetype: 'x',
      baseUrl: '#',
      now: new Date(0),
    })
    expect(late).toContain('DTEND:20270101T010000')
  })

  it('escapes text and links each session to its lab', () => {
    expect(ics).toContain('URL:https://example.test/app/#/patterns')
    const unfolded = ics.replace(/\r\n /g, '')
    expect(unfolded).toMatch(/DESCRIPTION:[^\r]*\\n/)
    expect(unfolded).toContain('clock\\, locks')
  })
})

describe('escapeText', () => {
  it('escapes backslashes, semicolons, commas and newlines', () => {
    expect(escapeText('a\\b; c, d\ne')).toBe('a\\\\b\\; c\\, d\\ne')
  })
})
