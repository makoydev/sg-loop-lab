import { ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { Surface } from './ui'

/*
 * A container for content wider than a phone: diagrams, tables, timelines.
 *
 * When the content fits it is a plain div. When it overflows it becomes a
 * focusable, labelled region (so it can be scrolled from the keyboard in every
 * browser), fades out at whichever edge has more to see, and shows a small
 * "scroll" cue until the reader first moves it.
 */

const FADE = 36

export function HScroll({
  label,
  surface = 'paper',
  follow,
  className,
  children,
}: {
  /** Accessible name for the region when it scrolls. */
  label: string
  /**
   * A horizontal span to keep in view, as fractions of the content width
   * (0 to 1). When it changes and is out of view, the region scrolls to it.
   */
  follow?: readonly [number, number]
  surface?: Surface
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState({ overflows: false, atStart: true, atEnd: true })
  const [moved, setMoved] = useState(false)

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const overflows = el.scrollWidth > el.clientWidth + 1
    const atStart = el.scrollLeft <= 1
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
    setState((s) =>
      s.overflows === overflows && s.atStart === atStart && s.atEnd === atEnd
        ? s
        : { overflows, atStart, atEnd },
    )
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    return () => observer.disconnect()
  }, [measure])

  const followFrom = follow?.[0]
  const followTo = follow?.[1]
  useEffect(() => {
    const el = ref.current
    if (!el || followFrom == null || followTo == null) return
    if (el.scrollWidth <= el.clientWidth + 1) return
    const from = followFrom * el.scrollWidth
    const to = followTo * el.scrollWidth
    const view = el.clientWidth
    const visible = from >= el.scrollLeft + FADE / 2 && to <= el.scrollLeft + view - FADE / 2
    if (visible) return
    const target = to - from > view ? from - FADE : (from + to) / 2 - view / 2
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({
      left: Math.max(0, Math.min(target, el.scrollWidth - view)),
      behavior: reduce ? 'auto' : 'smooth',
    })
  }, [followFrom, followTo])

  const { overflows, atStart, atEnd } = state
  const left = overflows && !atStart
  const right = overflows && !atEnd
  const mask =
    left || right
      ? `linear-gradient(to right, ${left ? 'transparent' : 'black'}, black ${left ? FADE : 0}px, black calc(100% - ${right ? FADE : 0}px), ${right ? 'transparent' : 'black'})`
      : undefined
  const maskStyle: CSSProperties | undefined = mask
    ? { maskImage: mask, WebkitMaskImage: mask }
    : undefined

  return (
    <div className="relative">
      <div
        ref={ref}
        tabIndex={overflows ? 0 : undefined}
        role={overflows ? 'region' : undefined}
        aria-label={overflows ? `${label}, scrolls sideways` : undefined}
        onScroll={() => {
          measure()
          if (!moved) setMoved(true)
        }}
        className={cn('thin-scroll overflow-x-auto', surface === 'film' && 'on-film', className)}
        style={maskStyle}
      >
        {children}
      </div>
      {overflows && !moved && right && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute right-1.5 bottom-3 flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium shadow-sm',
            surface === 'film'
              ? 'border border-film-rule bg-film-2 text-film-text'
              : 'border border-rule bg-card text-ink-2',
          )}
        >
          Scroll
          <ChevronRight size={12} strokeWidth={2.5} />
        </span>
      )}
    </div>
  )
}
