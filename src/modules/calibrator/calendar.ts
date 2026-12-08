import { ROUNDS, type RoundId } from './data'

/*
 * Turns the week planner's split into calendar sessions and an .ics file,
 * entirely in the browser. Times are written as floating local times (no time
 * zone), so 7:30 pm stays 7:30 pm in whatever calendar opens the file.
 *
 * Each round's hours are cut into sessions of at most an hour and a half,
 * longest first, each on the least-loaded day, avoiding a second session of
 * the same round on one day when that keeps the days roughly even.
 */

export const MAX_SESSION_HOURS = 1.5

export type Session = {
  day: number
  round: RoundId
  hours: number
  offset: number
}

/** Cut hours (in half-hour steps) into as few near-equal sessions as fit the cap. */
export function chunkHours(hours: number, max = MAX_SESSION_HOURS): number[] {
  const halves = Math.round(hours * 2)
  if (halves <= 0) return []
  const n = Math.ceil(halves / Math.round(max * 2))
  const base = Math.floor(halves / n)
  const extra = halves % n
  return Array.from({ length: n }, (_, i) => (base + (i < extra ? 1 : 0)) / 2)
}

export function planSessions(split: Record<RoundId, number>, days: number): Session[] {
  if (days < 1) return []
  const chunks = ROUNDS.map((r) => ({
    round: r.id,
    parts: chunkHours(split[r.id] ?? 0),
  }))
    // Heaviest rounds first, so they get the emptiest days.
    .sort((a, b) => (split[b.round] ?? 0) - (split[a.round] ?? 0))
  const queue: { round: RoundId; hours: number }[] = []
  const most = Math.max(0, ...chunks.map((c) => c.parts.length))
  for (let i = 0; i < most; i++) {
    for (const c of chunks) {
      const hours = c.parts[i]
      if (hours != null) queue.push({ round: c.round, hours })
    }
  }

  // Longest sessions first balances the days best; the sort is stable, so the
  // interleaving of rounds survives among sessions of the same length.
  queue.sort((a, b) => b.hours - a.hours)

  const load = Array.from({ length: days }, () => 0)
  const rounds = Array.from({ length: days }, () => new Set<RoundId>())
  const placed: Session[] = []
  for (const s of queue) {
    const lightest = Math.min(...load)
    // Prefer a day without this round, unless that costs more than half an hour of balance.
    const pick = (ok: (d: number) => boolean) => {
      let best = -1
      for (let d = 0; d < days; d++) {
        if (ok(d) && (best === -1 || load[d]! < load[best]!)) best = d
      }
      return best
    }
    let best = pick((d) => !rounds[d]!.has(s.round) && load[d]! <= lightest + 0.5)
    if (best === -1) best = pick(() => true)
    placed.push({ day: best, round: s.round, hours: s.hours, offset: load[best]! })
    load[best]! += s.hours
    rounds[best]!.add(s.round)
  }
  return placed.sort((a, b) => a.day - b.day || a.offset - b.offset)
}

/** The calendar dates to use: consecutive days, or weekdays only, from start. */
export function planDates(start: string, days: number, weekdaysOnly: boolean): string[] {
  const [y, m, d] = start.split('-').map(Number)
  if (!y || !m || !d) return []
  const out: string[] = []
  const date = new Date(Date.UTC(y, m - 1, d))
  while (out.length < days) {
    const dow = date.getUTCDay()
    if (!weekdaysOnly || (dow !== 0 && dow !== 6)) out.push(date.toISOString().slice(0, 10))
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return out
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A floating local date-time, `start` plus `minutes`, rolling over midnight. */
function stamp(date: string, minutes: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y!, m! - 1, d!, 0, minutes))
  return (
    `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}` +
    `T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00`
  )
}

export const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Fold to 75 octets per line, as RFC 5545 asks. */
export function fold(line: string): string {
  const bytes = new TextEncoder()
  if (bytes.encode(line).length <= 75) return line
  const parts: string[] = []
  let cur = ''
  let size = 0
  for (const ch of line) {
    const n = bytes.encode(ch).length
    const limit = parts.length === 0 ? 75 : 74 // continuation lines start with a space
    if (size + n > limit) {
      parts.push(cur)
      cur = ''
      size = 0
    }
    cur += ch
    size += n
  }
  parts.push(cur)
  return parts.join('\r\n ')
}

export function buildIcs({
  sessions,
  dates,
  time,
  archetype,
  baseUrl,
  now,
}: {
  sessions: Session[]
  dates: string[]
  /** Local start time, HH:MM. */
  time: string
  archetype: string
  /** The app's URL up to and including `#`, for links to each lab. */
  baseUrl: string
  now: Date
}): string {
  const [hh, mm] = time.split(':').map(Number)
  const startMinutes = (hh ?? 19) * 60 + (mm ?? 0)
  const dtstamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Loop Lab//Week plan//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  sessions.forEach((s, i) => {
    const round = ROUNDS.find((r) => r.id === s.round)!
    const date = dates[s.day]
    if (!date) return
    const begin = startMinutes + s.offset * 60
    const url = `${baseUrl}${round.path}`
    lines.push(
      'BEGIN:VEVENT',
      `UID:${date}-${i}-${s.round}@loop-lab`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${stamp(date, begin)}`,
      `DTEND:${stamp(date, begin + s.hours * 60)}`,
      `SUMMARY:${escapeText(`Prep: ${round.short} (${s.hours} h)`)}`,
      `DESCRIPTION:${escapeText(`${round.what}\nPractise in ${round.lab}: ${url}\nPlanned for a ${archetype} loop.`)}`,
      `URL:${url}`,
      'TRANSP:OPAQUE',
      'END:VEVENT',
    )
  })
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
