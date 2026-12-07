import { ArrowRight, Check, Eye, Lock, MessageSquare, Printer, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Rich } from '@/components/Rich'
import { Button, Card, Chip, Kicker, Toggle } from '@/components/ui'
import { cn } from '@/lib/cn'
import { LABS, lineStyle, type LabMeta } from '@/lib/lines'
import { REVIEW, type ReviewEntry } from '@/lib/review'
import { to } from '@/lib/router'
import { useLocalStorage, useProgress, type ProgressMap } from '@/lib/storage'
import { EMPTY_SAID, localDate, saidOn, toggleSaid, type SaidRecord } from './said'

/*
 * Every lab's last rung on one page, for the hour before an interview: the
 * headline, the sentence to say out loud, and the traps. A lab you have not
 * reached the Takeaway of stays folded, so the page never gives away an answer
 * you have not tried for, unless you ask it to.
 *
 * It also prints compactly, to take along: only the unfolded labs,
 * every line visible (Test me is ignored on paper), and no screen controls.
 *
 * Each line can be marked as said today. The marks clear at local midnight,
 * because the point is to say them again tomorrow.
 */

function isUnlocked(progress: ProgressMap, ladder: string): boolean {
  const p = progress[ladder]
  return Boolean(p && (p.solved || p.rung >= 3))
}

function SayIt({
  text,
  hidden,
  onReveal,
  said,
  onSaid,
}: {
  text: string
  hidden: boolean
  onReveal: () => void
  said: boolean
  onSaid: () => void
}) {
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-3 bg-ink px-5 py-4 text-paper sm:px-6 print:border-l-[3px] print:border-ink print:bg-transparent print:py-0 print:pr-0 print:pl-3 print:text-ink">
      <MessageSquare size={17} className="mt-1 shrink-0 text-trace print:hidden" aria-hidden />
      <div className="min-w-0 flex-[1_1_15rem]">
        <div className="kicker text-trace print:hidden">Say it out loud</div>
        {hidden && (
          <button
            type="button"
            onClick={onReveal}
            className="mt-2 flex w-full items-center gap-2 rounded-lg border print:hidden border-dashed border-paper/30 px-3 py-2.5 text-left text-[14px] text-paper/85 transition-colors duration-150 hover:border-paper/60 hover:text-paper"
          >
            <Eye size={15} className="shrink-0" aria-hidden />
            Say your version first, then show the line
          </button>
        )}
        <p
          className={cn(
            'display mt-1.5 text-[16.5px] leading-snug font-[420] italic print:mt-0 print:text-[10.5pt]',
            hidden && 'hidden print:block',
          )}
        >
          {text}
        </p>
      </div>
      <button
        type="button"
        aria-pressed={said}
        onClick={onSaid}
        className={cn(
          'ml-[31px] flex h-8 shrink-0 items-center gap-1.5 self-start rounded-full border px-3 sm:ml-0 text-[12.5px] font-medium transition-colors duration-150 print:hidden',
          said
            ? 'border-trace bg-trace text-ink'
            : 'border-paper/30 text-paper/85 hover:border-paper/60 hover:text-paper',
        )}
      >
        <Check size={13} strokeWidth={2.75} aria-hidden className={cn(!said && 'opacity-50')} />
        {said ? 'Said today' : 'I said it'}
      </button>
    </div>
  )
}

function EntryCard({
  entry,
  locked,
  testing,
  onUnlock,
  said,
  onSaid,
}: {
  entry: ReviewEntry
  locked: boolean
  testing: boolean
  onUnlock: () => void
  said: boolean
  onSaid: () => void
}) {
  const [shown, setShown] = useState(false)

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h3 className="kicker text-line print:text-[7.5pt]">{entry.scenario}</h3>
      <a
        href={to(`/${entry.ladder}`)}
        className="group inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink print:hidden"
      >
        Open in the lab
        <ArrowRight
          size={13}
          className="transition-transform duration-150 group-hover:translate-x-0.5"
          aria-hidden
        />
      </a>
    </div>
  )

  if (locked) {
    return (
      <Card className="flex flex-col gap-3 border-dashed px-5 py-4 shadow-none sm:px-6 print:hidden">
        {header}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex min-w-0 flex-[1_1_16rem] items-start gap-2 text-[14px] leading-snug text-ink-2">
            <Lock size={14} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
            Folded until you reach this lab's Takeaway, so you try it cold first.
          </p>
          <Button variant="outline" size="sm" onClick={onUnlock}>
            Show it anyway
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden print:break-inside-avoid print:rounded-none print:border-0 print:bg-transparent print:shadow-none">
      <div className="flex flex-col gap-2.5 px-5 pt-4 pb-4 sm:px-6 print:gap-0.5 print:px-0 print:pt-0 print:pb-1.5">
        {header}
        <p className="display text-[clamp(1.1rem,2vw,1.3rem)] leading-[1.25] font-[540] text-ink print:text-[11pt]">
          {entry.headline}
        </p>
      </div>
      <SayIt
        text={entry.sayIt}
        hidden={testing && !shown}
        onReveal={() => setShown(true)}
        said={said}
        onSaid={onSaid}
      />
      <div className="px-5 py-4 sm:px-6 print:px-0 print:pt-1.5 print:pb-0">
        <Kicker className="flex items-center gap-1.5 text-bad print:hidden">
          <TriangleAlert size={12} aria-hidden /> Where the signal is lost
        </Kicker>
        <ul className="mt-2 grid gap-x-6 gap-y-2 md:grid-cols-2 print:mt-0 print:grid-cols-2 print:gap-x-4 print:gap-y-0.5">
          {entry.traps.map((trap) => (
            <li
              key={trap}
              className="border-l-2 border-bad/40 pl-3 text-[13.5px] leading-snug text-ink-2 print:pl-2 print:text-[8.5pt] print:before:content-['Avoid:_'] print:before:font-semibold"
            >
              <Rich text={trap} />
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

function LabGroup({
  lab,
  entries,
  progress,
  testing,
  revealed,
  onReveal,
  said,
  onSaid,
}: {
  lab: LabMeta
  entries: ReviewEntry[]
  progress: ProgressMap
  testing: boolean
  revealed: Set<string>
  onReveal: (ladder: string) => void
  said: string[]
  onSaid: (ladder: string) => void
}) {
  const shown = entries.filter(
    (entry) => isUnlocked(progress, entry.ladder) || revealed.has(entry.ladder),
  ).length
  return (
    <section
      style={lineStyle(lab.color)}
      aria-labelledby={`review-${lab.id}`}
      className={cn(shown === 0 && 'print:hidden')}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 print:break-after-avoid">
        <span className="num rounded-md bg-line px-1.5 py-0.5 text-[11px] font-semibold tracking-wider text-white">
          {lab.code}
        </span>
        <h2 id={`review-${lab.id}`} className="text-[22px] leading-tight font-[560] print:text-[12pt]">
          {lab.name}
        </h2>
        <span className="text-[13.5px] text-ink-3 print:text-[8.5pt]">{lab.round}</span>
      </div>
      <ol className="mt-4 flex flex-col gap-4 print:mt-2 print:gap-3">
        {entries.map((entry) => (
          <li key={entry.ladder}>
            <EntryCard
              entry={entry}
              locked={!isUnlocked(progress, entry.ladder) && !revealed.has(entry.ladder)}
              testing={testing}
              onUnlock={() => onReveal(entry.ladder)}
              said={said.includes(entry.ladder)}
              onSaid={() => onSaid(entry.ladder)}
            />
          </li>
        ))}
      </ol>
    </section>
  )
}

export default function Review() {
  const { progress } = useProgress()
  const [testing, setTesting] = useLocalStorage('review-test', false)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())
  const [saidRecord, setSaidRecord] = useLocalStorage<SaidRecord>('review-said', EMPTY_SAID)
  const today = localDate()
  const said = saidOn(saidRecord, today)
  const markSaid = (ladder: string) => setSaidRecord((prev) => toggleSaid(prev, ladder, today))

  const unlocked = REVIEW.filter((e) => isUnlocked(progress, e.ladder)).length
  const folded = REVIEW.filter(
    (e) => !isUnlocked(progress, e.ladder) && !revealed.has(e.ladder),
  ).length

  const shown = REVIEW.length - folded
  const open = REVIEW.filter((e) => isUnlocked(progress, e.ladder) || revealed.has(e.ladder))
  const saidOpen = open.filter((e) => said.includes(e.ladder)).length
  const reveal = (ladder: string) => setRevealed((prev) => new Set(prev).add(ladder))
  const revealAll = () => setRevealed(new Set(REVIEW.map((e) => e.ladder)))

  const groups = LABS.map((lab) => ({
    lab,
    entries: REVIEW.filter((e) => e.lab === lab.id),
  })).filter((g) => g.entries.length > 0)

  return (
    <div style={lineStyle('var(--color-ink)')} className="flex flex-col gap-12 print:gap-5">
      <header className="max-w-3xl">
        <Kicker>The night before</Kicker>
        <h1 className="mt-3 text-[clamp(2rem,4.4vw,3.1rem)] leading-[1.04] font-[560] print:mt-1 print:text-[18pt]">
          Say it out loud.
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-2 print:hidden">
          Every lab ends with one sentence worth saying in the room. Here are all {REVIEW.length},
          with the traps that lose the signal. Read each one aloud once. Hearing yourself say it is
          what makes it come out under pressure.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center print:hidden">
          <Chip tone={unlocked === REVIEW.length ? 'ok' : 'neutral'} className="self-start">
            {unlocked} of {REVIEW.length} worked through
          </Chip>
          {shown > 0 && (
            <Chip
              tone={saidOpen === shown ? 'ok' : 'neutral'}
              className="self-start"
              aria-live="polite"
            >
              {saidOpen} of {shown} said today
            </Chip>
          )}
          {folded > 0 && (
            <Button variant="outline" size="sm" onClick={revealAll} className="self-start">
              Unfold the {folded} you have not reached
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            icon={<Printer size={14} aria-hidden />}
            onClick={() => window.print()}
            disabled={shown === 0}
            className="self-start"
          >
            Print
          </Button>
        </div>
        {folded > 0 && shown > 0 && (
          <p className="hidden text-[9pt] text-ink-3 print:mt-1 print:block">
            {folded} of {REVIEW.length} labs not reached yet, so left off this printout.
          </p>
        )}
        <Toggle
          checked={testing}
          onChange={setTesting}
          label="Test me"
          hint="Hide each line until you have said your own version."
          className="mt-4 max-w-md rounded-xl border border-rule bg-card px-3.5 py-2.5 print:hidden"
        />
      </header>

      {groups.map(({ lab, entries }) => (
        <LabGroup
          key={lab.id}
          lab={lab}
          entries={entries}
          progress={progress}
          testing={testing}
          revealed={revealed}
          onReveal={reveal}
          said={said}
          onSaid={markSaid}
        />
      ))}
    </div>
  )
}
