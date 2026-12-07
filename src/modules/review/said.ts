/*
 * Which review lines have been said out loud today. Stored with the date so
 * the list empties itself at local midnight: rehearsal is a daily habit, not
 * a box ticked once.
 */

export type SaidRecord = { date: string; ladders: string[] }

export const EMPTY_SAID: SaidRecord = { date: '', ladders: [] }

/** Local calendar date as YYYY-MM-DD (not UTC, so it turns over at local midnight). */
export function localDate(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** The ladders said on `today`; anything stored for another day counts as nothing. */
export function saidOn(record: SaidRecord | null | undefined, today: string): string[] {
  if (!record || record.date !== today || !Array.isArray(record.ladders)) return []
  return record.ladders.filter((l): l is string => typeof l === 'string')
}

/** Mark or unmark one ladder for `today`, dropping any other day's ticks. */
export function toggleSaid(
  record: SaidRecord | null | undefined,
  ladder: string,
  today: string,
): SaidRecord {
  const current = saidOn(record, today)
  const ladders = current.includes(ladder)
    ? current.filter((l) => l !== ladder)
    : [...current, ladder]
  return { date: today, ladders }
}
