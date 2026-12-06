import { Mic, Play, RotateCcw, SkipForward, Square } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, Chip, Kicker, Segmented } from '@/components/ui'
import { clamp, cn, type Tone } from '@/lib/cn'
import { LINE_BY_ID, REFERENCE_ORDER } from '../content/opening'
import {
  FAST_WPM,
  OPENING_BUDGET_SECONDS,
  SHORT_SECONDS,
  speakingSeconds,
  summariseRehearsal,
  type RehearsalVerdict,
} from '../logic'

/*
 * The lab estimates speaking time from word counts. This runs the real thing:
 * say the opening out loud, tap once at the end of each line, and see where
 * the ninety seconds actually ran out. Nothing is recorded; the clock only
 * knows when you tapped.
 */

const SCALE = 120

const clock = (seconds: number) => {
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

type Phase = 'idle' | 'running' | 'done'
const NONE: number[] = []
type Source = 'mine' | 'reference'

const VERDICT_TONE: Record<RehearsalVerdict, Tone> = {
  over: 'bad',
  fast: 'warn',
  short: 'warn',
  good: 'ok',
}

export function Rehearsal({ order }: { order: string[] }) {
  const [source, setSource] = useState<Source>(order.length > 0 ? 'mine' : 'reference')
  const ids = source === 'mine' && order.length > 0 ? order : REFERENCE_ORDER
  const lines = useMemo(() => ids.flatMap((id) => (LINE_BY_ID[id] ? [LINE_BY_ID[id]] : [])), [ids])

  // A run belongs to one opening. Switching opening (or reordering the lines
  // in the lab) leaves the old run behind, and this one reads as not started.
  const key = ids.join()
  const [run, setRun] = useState<{ key: string; phase: Phase; ends: number[] }>({
    key,
    phase: 'idle',
    ends: [],
  })
  const fresh = run.key === key
  const phase: Phase = fresh ? run.phase : 'idle'
  const ends = fresh ? run.ends : NONE
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(0)
  const nextRef = useRef<HTMLButtonElement>(null)
  const startButtonRef = useRef<HTMLButtonElement>(null)
  const [announce, setAnnounce] = useState('')

  useEffect(() => {
    if (phase !== 'running') return
    let announced = false
    const tick = () => {
      const t = (performance.now() - startRef.current) / 1000
      setElapsed(t)
      // Say it once when the budget runs out, for anyone not watching the clock.
      if (!announced && t > OPENING_BUDGET_SECONDS) {
        announced = true
        setAnnounce('Ninety seconds.')
      }
    }
    const timer = window.setInterval(tick, 100)
    return () => window.clearInterval(timer)
  }, [phase])

  const current = phase === 'running' ? ends.length : -1
  const planned = useMemo(() => {
    const starts: number[] = []
    let t = 0
    for (const line of lines) {
      starts.push(t)
      t += speakingSeconds(line.words)
    }
    return { starts, total: t }
  }, [lines])

  const start = () => {
    startRef.current = performance.now()
    setRun({ key, phase: 'running', ends: [] })
    setElapsed(0)
    setAnnounce(`Line 1 of ${lines.length}: ${lines[0]?.label ?? ''}`)
    requestAnimationFrame(() => nextRef.current?.focus())
  }

  const next = () => {
    const t = (performance.now() - startRef.current) / 1000
    const nextEnds = [...ends, t]
    const finished = nextEnds.length >= lines.length
    setRun({ key, phase: finished ? 'done' : 'running', ends: nextEnds })
    setElapsed(t)
    if (finished) {
      setAnnounce('Done.')
      requestAnimationFrame(() => startButtonRef.current?.focus())
    } else {
      const line = lines[nextEnds.length]
      setAnnounce(`Line ${nextEnds.length + 1} of ${lines.length}: ${line?.label ?? ''}`)
    }
  }

  const stop = () => {
    setRun({ key, phase: ends.length > 0 ? 'done' : 'idle', ends })
    setAnnounce('')
  }

  const summary = useMemo(
    () => (phase === 'done' ? summariseRehearsal(lines.map((l) => l.words), ends) : null),
    [phase, lines, ends],
  )

  const shownSeconds = phase === 'done' ? (summary?.seconds ?? 0) : elapsed
  const over = shownSeconds > OPENING_BUDGET_SECONDS

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-rule px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-[1_1_18rem]">
          <Kicker className="flex items-center gap-1.5 text-line">
            <Mic size={12} aria-hidden /> Rehearse it out loud
          </Kicker>
          <h3 className="mt-1 text-[19px] leading-tight font-[560]">
            Say it, tap at the end of each line, and let the clock judge
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-snug text-ink-2">
            The estimate assumes 150 words a minute. Nerves usually change that. Nothing is
            recorded: the clock only knows when you tapped.
          </p>
        </div>
        <Segmented<Source>
          value={source}
          onChange={setSource}
          label="Which opening to rehearse"
          options={[
            { value: 'mine', label: 'Your order', disabled: order.length === 0 },
            { value: 'reference', label: 'Reference order' },
          ]}
        />
      </div>

      <div className="px-5 py-5 sm:px-6">
        {/* clock */}
        <div className="flex items-baseline justify-between gap-3">
          <span
            className={cn(
              'num text-[clamp(2rem,6vw,2.75rem)] leading-none font-medium tabular-nums',
              over ? 'text-bad' : 'text-ink',
            )}
            aria-hidden={phase === 'running'}
          >
            {clock(shownSeconds)}
          </span>
          <span className="num text-[13px] text-ink-3">
            planned {Math.round(planned.total)}s · mark {OPENING_BUDGET_SECONDS}s
          </span>
        </div>
        <div className="relative mt-3 h-2.5 rounded-full bg-paper-3" aria-hidden>
          <div
            className={cn(
              'absolute inset-y-0 left-0 rounded-full transition-[background-color] duration-300',
              over ? 'bg-bad' : 'bg-line',
            )}
            style={{ width: `${clamp((shownSeconds / SCALE) * 100, 0, 100)}%` }}
          />
          {planned.starts.slice(1).map((t, i) => (
            <span
              key={i}
              className="absolute inset-y-0 w-px bg-paper"
              style={{ left: `${(t / SCALE) * 100}%` }}
            />
          ))}
          <span
            className="absolute -top-1.5 h-5.5 w-0.5 rounded-full bg-ink"
            style={{ left: `${(OPENING_BUDGET_SECONDS / SCALE) * 100}%` }}
          />
        </div>

        {/* lines */}
        <ol className="mt-5 flex flex-col gap-1.5">
          {lines.map((line, i) => {
            const done = i < ends.length
            const active = i === current
            const actual = done ? (ends[i] ?? 0) - (i > 0 ? (ends[i - 1] ?? 0) : 0) : null
            const plan = speakingSeconds(line.words)
            const delta = actual != null ? Math.round(actual - plan) : 0
            return (
              <li
                key={line.id}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex gap-3 rounded-xl border px-3.5 py-2.5 transition-colors duration-200',
                  active ? 'border-line bg-line/[0.07]' : 'border-transparent',
                  phase === 'running' && !active && !done && 'opacity-60',
                )}
              >
                <span className="num mt-0.5 w-5 shrink-0 text-[12px] text-ink-3">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-ink-2">{line.label}</div>
                  <p
                    className={cn(
                      'mt-0.5 leading-[1.45] text-ink',
                      active ? 'text-[16px]' : 'text-[14px]',
                      done && phase === 'running' && 'text-ink-3',
                    )}
                  >
                    {line.text}
                  </p>
                </div>
                <span className="num shrink-0 pt-0.5 text-right text-[12px] text-ink-3">
                  {actual != null ? (
                    <>
                      <span className="text-ink">{Math.round(actual)}s</span>
                      {delta !== 0 && (
                        <span className={cn('block', delta > 0 ? 'text-warn' : 'text-ink-3')}>
                          {delta > 0 ? `+${delta}` : delta}s
                        </span>
                      )}
                    </>
                  ) : (
                    `~${Math.round(plan)}s`
                  )}
                </span>
              </li>
            )
          })}
        </ol>

        {summary && (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-rule bg-paper-2/60 p-4">
            <div className="flex flex-wrap gap-2">
              <Chip tone={VERDICT_TONE[summary.verdict]} dot>
                {Math.round(summary.seconds)}s of {OPENING_BUDGET_SECONDS}s
              </Chip>
              <Chip tone={summary.wpm > FAST_WPM ? 'warn' : 'neutral'}>
                {Math.round(summary.wpm)} words a minute
              </Chip>
              {ends.length < lines.length && (
                <Chip>
                  stopped after {ends.length} of {lines.length} lines
                </Chip>
              )}
            </div>
            <p className="text-[14.5px] leading-relaxed text-ink">
              <Verdict
                verdict={summary.verdict}
                wpm={summary.wpm}
                overrunLabel={
                  summary.overrunLine != null ? lines[summary.overrunLine]?.label : undefined
                }
              />
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-rule bg-paper-2/50 px-5 py-3 sm:px-6">
        {phase === 'running' ? (
          <>
            <Button
              ref={nextRef}
              variant="line"
              size="lg"
              icon={<SkipForward size={16} aria-hidden />}
              onClick={next}
              className="min-w-44"
            >
              {current === lines.length - 1 ? 'Finish' : 'Next line'}
            </Button>
            <Button variant="ghost" icon={<Square size={14} aria-hidden />} onClick={stop}>
              Stop
            </Button>
            <span className="ml-auto text-[12.5px] text-ink-3">
              Line {current + 1} of {lines.length}
            </span>
          </>
        ) : (
          <>
            <Button
              ref={startButtonRef}
              variant="line"
              size="lg"
              icon={
                phase === 'done' ? (
                  <RotateCcw size={16} aria-hidden />
                ) : (
                  <Play size={16} aria-hidden />
                )
              }
              onClick={start}
              disabled={lines.length === 0}
            >
              {phase === 'done' ? 'Run it again' : 'Start, then speak'}
            </Button>
            <span className="text-[12.5px] text-ink-3">
              Tap “Next line”, or press Space, as you finish each line.
            </span>
          </>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </Card>
  )
}

function Verdict({
  verdict,
  wpm,
  overrunLabel,
}: {
  verdict: RehearsalVerdict
  wpm: number
  overrunLabel?: string
}) {
  const pace = Math.round(wpm)
  if (verdict === 'over') {
    return (
      <>
        You passed {OPENING_BUDGET_SECONDS} seconds during <strong>{overrunLabel}</strong>. Shorten
        or cut a line before it rather than the close: the ask at the end is what the panel
        remembers.
      </>
    )
  }
  if (verdict === 'fast') {
    return (
      <>
        Inside the time, but at {pace} words a minute a panel taking notes falls behind (much past{' '}
        {FAST_WPM} it does). Cut a line instead of speeding up.
      </>
    )
  }
  if (verdict === 'short') {
    return (
      <>
        Under {SHORT_SECONDS} seconds. There is room for one more proof, ideally one with a number
        in it.
      </>
    )
  }
  return (
    <>
      Inside {OPENING_BUDGET_SECONDS} seconds at {pace} words a minute: a pace a panel can follow
      and still write down. Now say it again with your own systems and numbers.
    </>
  )
}
