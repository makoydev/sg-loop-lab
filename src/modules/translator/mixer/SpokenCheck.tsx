import { Check, Mic, Play, RotateCcw, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Card, Chip, Kicker } from '@/components/ui'
import { clamp, cn, type Tone } from '@/lib/cn'
import type { Question } from '../content/mixer'
import {
  ANSWER_MAX_SECONDS,
  ANSWER_MIN_SECONDS,
  LEVELS,
  readSpoken,
  SPOKEN_PARTS,
  type Level,
  type SpokenPart,
} from '../logic'

/*
 * Picking the senior sentence from four is recognition. The round needs
 * recall: your own story, out loud, with all five parts in it. Answer with the
 * clock running, then tick only what you actually said. Nothing is recorded.
 */

const SCALE = 150

const PART_META: Record<SpokenPart, { label: string; probe: string; missing: string }> = {
  decision: {
    label: 'Decision',
    probe: 'A sentence where “I” chose something, such as “I said no and offered a smaller launch”.',
    missing:
      'No decision in the first person, so the panel hears what the team did and cannot place you in it. Start the next try with “I decided”.',
  },
  mechanism: {
    label: 'Mechanism',
    probe: 'Something they could find in a repository or a runbook: a flag, a key, a check, an alert.',
    missing:
      'No mechanism, so the answer cannot be probed. Name the one thing in the code or the runbook that made it safe.',
  },
  number: {
    label: 'Number',
    probe: 'What moved, from what to what, or how much it was worth.',
    missing:
      'No number. Even a rough one (“from about 40 a week to none”) turns a claim into a result.',
  },
  tradeoff: {
    label: 'Trade-off',
    probe: 'What it cost you, said plainly: time, scope, money, goodwill.',
    missing:
      'No cost attached, so the result sounds like luck. Say what you gave up for it and why it was worth it.',
  },
  next: {
    label: 'Next time',
    probe: 'A habit or default that changed because of it.',
    missing:
      'No “next time”. One sentence on what you now do by default is what separates staff-track from senior.',
  },
}

const LEVEL_TONE: Record<Level, Tone> = { mid: 'warn', senior: 'trace', staff: 'ok' }

const clock = (seconds: number) => {
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

type Phase = 'idle' | 'running' | 'check'

export function SpokenCheck({ question }: { question: Question }) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [timed, setTimed] = useState<number | null>(null)
  const [said, setSaid] = useState<SpokenPart[]>([])
  const startRef = useRef(0)
  const doneRef = useRef<HTMLButtonElement>(null)
  const checkRef = useRef<HTMLFieldSetElement>(null)

  useEffect(() => {
    if (phase !== 'running') return
    const timer = window.setInterval(
      () => setElapsed((performance.now() - startRef.current) / 1000),
      200,
    )
    return () => window.clearInterval(timer)
  }, [phase])

  const start = () => {
    startRef.current = performance.now()
    setElapsed(0)
    setTimed(null)
    setSaid([])
    setPhase('running')
    requestAnimationFrame(() => doneRef.current?.focus())
  }

  const finish = () => {
    const t = (performance.now() - startRef.current) / 1000
    setElapsed(t)
    setTimed(t)
    setPhase('check')
    requestAnimationFrame(() => checkRef.current?.querySelector('input')?.focus())
  }

  const skipTimer = () => {
    setTimed(null)
    setSaid([])
    setPhase('check')
    requestAnimationFrame(() => checkRef.current?.querySelector('input')?.focus())
  }

  const toggle = (part: SpokenPart) =>
    setSaid((prev) => (prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part]))

  const reading = readSpoken(said, timed)
  const shown = phase === 'running' ? elapsed : (timed ?? 0)
  const outside = timed != null && reading.pace !== 'ok'

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-rule px-5 py-4 sm:px-6">
        <Kicker className="flex items-center gap-1.5 text-line">
          <Mic size={12} aria-hidden /> Now say it out loud
        </Kicker>
        <h3 className="mt-1 text-[19px] leading-tight font-[560]">
          Answer it with your own story, then tick what you actually said
        </h3>
        <p className="mt-2 border-l-2 border-line/50 pl-3 text-[15px] leading-snug text-ink">
          {question.question}
        </p>
        <p className="mt-2 text-[13px] leading-snug text-ink-3">
          Choosing the senior sentence is recognition. The room asks for recall. Nothing is
          recorded: the clock only knows when you pressed the buttons.
        </p>
      </div>

      <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
        {/* clock */}
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <span
              className={cn(
                'num text-[clamp(1.8rem,5vw,2.4rem)] leading-none font-medium tabular-nums',
                outside ? 'text-warn' : 'text-ink',
                phase === 'idle' && 'text-ink-3',
              )}
              aria-hidden={phase === 'running'}
            >
              {phase === 'check' && timed == null ? 'untimed' : clock(shown)}
            </span>
            <span className="num text-[12.5px] text-ink-3">aim for 1:00 to 2:00</span>
          </div>
          <div className="relative mt-3 h-2.5 rounded-full bg-paper-3" aria-hidden>
            <div
              className="absolute inset-y-0 rounded-full bg-ok/15"
              style={{
                left: `${(ANSWER_MIN_SECONDS / SCALE) * 100}%`,
                width: `${((ANSWER_MAX_SECONDS - ANSWER_MIN_SECONDS) / SCALE) * 100}%`,
              }}
            />
            <div
              className={cn(
                'absolute inset-y-0 left-0 rounded-full',
                shown > ANSWER_MAX_SECONDS ? 'bg-warn' : 'bg-line',
              )}
              style={{ width: `${clamp((shown / SCALE) * 100, 0, 100)}%` }}
            />
          </div>
        </div>

        {phase === 'check' && (
          <fieldset ref={checkRef} className="flex flex-col gap-2">
            <legend className="text-[14.5px] font-semibold text-ink">
              Which of these did you actually say? Be strict.
            </legend>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              {SPOKEN_PARTS.map((part, i) => {
                const on = said.includes(part)
                return (
                  <label
                    key={part}
                    className={cn(
                      'flex cursor-pointer gap-3 rounded-xl border px-3.5 py-2.5 transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-line',
                      on ? 'border-line bg-line/[0.06]' : 'border-rule hover:border-rule-2',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={on}
                      onChange={() => toggle(part)}
                    />
                    <span
                      className={cn(
                        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-150',
                        on ? 'border-line bg-line text-white' : 'border-rule-2 bg-card',
                      )}
                      aria-hidden
                    >
                      {on && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14px] font-semibold text-ink">
                        <span className="num mr-1.5 text-[11px] text-ink-3">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {PART_META[part].label}
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">
                        {PART_META[part].probe}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}

        {phase === 'check' && (
          <div
            className="flex flex-col gap-2.5 rounded-xl border border-rule bg-paper-2/60 p-4"
            aria-live="polite"
          >
            <div className="flex flex-wrap gap-2">
              <Chip tone={LEVEL_TONE[reading.level]} dot>
                {LEVELS.find((l) => l.level === reading.level)?.label}
              </Chip>
              <Chip>{reading.said} of 5 parts said</Chip>
              {timed != null && (
                <Chip tone={reading.pace === 'ok' ? 'neutral' : 'warn'}>{clock(timed)}</Chip>
              )}
            </div>
            <p className="text-[14.5px] leading-relaxed text-ink">
              {reading.missing[0]
                ? PART_META[reading.missing[0]].missing
                : 'All five, in your own words. Say it once more tomorrow without looking at the list.'}
            </p>
            {reading.pace === 'short' && (
              <p className="text-[13.5px] leading-snug text-ink-2">
                Under a minute: the panel will ask follow-ups to get what you left out. Better to
                offer it.
              </p>
            )}
            {reading.pace === 'long' && (
              <p className="text-[13.5px] leading-snug text-ink-2">
                Over two minutes. Shorten the frame to one breath: that is usually where the time
                goes.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-rule bg-paper-2/50 px-5 py-3 sm:px-6">
        {phase === 'running' ? (
          <>
            <Button
              ref={doneRef}
              variant="line"
              size="lg"
              icon={<Square size={14} aria-hidden />}
              onClick={finish}
            >
              I have finished
            </Button>
            <span className="text-[12.5px] text-ink-3">Answer out loud, then press this.</span>
          </>
        ) : (
          <>
            <Button
              variant="line"
              size="lg"
              icon={
                phase === 'check' ? <RotateCcw size={16} aria-hidden /> : <Play size={16} aria-hidden />
              }
              onClick={start}
            >
              {phase === 'check' ? 'Answer again' : 'Start, then answer'}
            </Button>
            {phase === 'idle' && (
              <Button variant="ghost" onClick={skipTimer}>
                Skip the clock
              </Button>
            )}
          </>
        )}
      </div>
    </Card>
  )
}
