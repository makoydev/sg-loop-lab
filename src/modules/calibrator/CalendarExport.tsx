import { CalendarPlus, Download } from 'lucide-react'
import { useId, useState } from 'react'
import { Button, Segmented } from '@/components/ui'
import { localDate, nextDay } from '@/lib/dates'
import { useLocalStorage } from '@/lib/storage'
import { buildIcs, planDates, planSessions } from './calendar'
import { ROUNDS, type Archetype, type RoundId } from './data'

/*
 * Puts the week's split into the user's own calendar. The file is built in
 * the browser and handed straight to the download: nothing leaves the page.
 */

type Days = 'all' | 'weekdays'

const DAY_FMT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

const dayLabel = (date: string) => DAY_FMT.format(new Date(`${date}T00:00:00Z`))

const clockLabel = (minutes: number) => {
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`
}

const inputClass =
  'mt-1 h-10 w-full rounded-lg border border-rule-2 bg-card px-3 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line'

export function CalendarExport({
  archetype,
  split,
}: {
  archetype: Archetype
  split: Record<RoundId, number>
}) {
  const ids = useId()
  const [start, setStart] = useState(() => nextDay(localDate()))
  const [time, setTime] = useLocalStorage('week-time', '19:30')
  const [days, setDays] = useLocalStorage<Days>('week-days', 'all')

  const count = days === 'weekdays' ? 5 : 7
  const dates = planDates(start, count, days === 'weekdays')
  const sessions = planSessions(split, count)
  const [hh, mm] = time.split(':').map(Number)
  const startMinutes = (hh ?? 19) * 60 + (mm ?? 0)
  const valid = dates.length === count && /^\d{2}:\d{2}$/.test(time)

  const download = () => {
    const ics = buildIcs({
      sessions,
      dates,
      time,
      archetype: archetype.name,
      baseUrl: `${location.origin}${location.pathname}#`,
      now: new Date(),
    })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `loop-lab-week-${start}.ics`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="mt-6 border-t border-rule pt-5">
      <div className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">
        <CalendarPlus size={16} className="text-line" aria-hidden />
        Put it in your calendar
      </div>
      <p className="mt-1 text-[13.5px] leading-snug text-ink-2">
        Sessions of up to an hour and a half, mixed so no evening is all one round. The file is made
        on this page; nothing is sent anywhere.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-[repeat(2,minmax(0,11rem))_auto] sm:items-end">
        <label className="block text-[12.5px] font-medium text-ink-2" htmlFor={`${ids}-start`}>
          First day
          <input
            id={`${ids}-start`}
            type="date"
            value={start}
            min={localDate()}
            onChange={(e) => e.target.value && setStart(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block text-[12.5px] font-medium text-ink-2" htmlFor={`${ids}-time`}>
          Start time
          <input
            id={`${ids}-time`}
            type="time"
            value={time}
            step={900}
            onChange={(e) => e.target.value && setTime(e.target.value)}
            className={inputClass}
          />
        </label>
        <Segmented<Days>
          value={days}
          onChange={setDays}
          label="Which days"
          className="self-end justify-self-start"
          options={[
            { value: 'all', label: 'Every day' },
            { value: 'weekdays', label: 'Weekdays' },
          ]}
        />
      </div>

      <ol className="mt-4 flex flex-col divide-y divide-rule rounded-xl border border-rule">
        {dates.map((date, d) => {
          const today = sessions.filter((s) => s.day === d)
          const total = today.reduce((a, s) => a + s.hours, 0)
          return (
            <li
              key={date}
              className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3.5 py-2 text-[13.5px]"
            >
              <span className="num w-[5.5rem] shrink-0 text-[12.5px] whitespace-nowrap text-ink-2">
                {dayLabel(date)}
              </span>
              {today.length === 0 ? (
                <span className="text-ink-3">Rest</span>
              ) : (
                <>
                  <span className="num w-[8.5rem] shrink-0 text-[12.5px] whitespace-nowrap text-ink-3">
                    {clockLabel(startMinutes)} to {clockLabel(startMinutes + total * 60)}
                  </span>
                  <span className="flex min-w-0 flex-[1_1_12rem] flex-wrap gap-x-3 gap-y-0.5">
                    {today.map((s) => {
                      const round = ROUNDS.find((r) => r.id === s.round)!
                      return (
                        <span key={s.round} className="flex items-center gap-1.5 text-ink">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: round.color }}
                            aria-hidden
                          />
                          {round.short}
                          <span className="num text-[12px] text-ink-3">{s.hours} h</span>
                        </span>
                      )
                    })}
                  </span>
                </>
              )}
            </li>
          )
        })}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          variant="line"
          icon={<Download size={15} aria-hidden />}
          onClick={download}
          disabled={!valid || sessions.length === 0}
        >
          Download the week (.ics)
        </Button>
        <span className="text-[12.5px] text-ink-3">
          Opens in Google Calendar, Apple Calendar or Outlook. {sessions.length} sessions.
        </span>
      </div>
    </div>
  )
}
