import { describe, expect, it } from 'vitest'
import { money, REFERENCE } from '@/modules/design/agent/model'
import { LABS } from './lines'
import { REVIEW, reviewFor } from './review'

describe('review entries', () => {
  it('cover every hint ladder exactly once', () => {
    const ladders = LABS.flatMap((lab) => lab.ladders).sort()
    expect(REVIEW.map((e) => e.ladder).sort()).toEqual(ladders)
  })

  it('sit in the lab their ladder belongs to', () => {
    for (const entry of REVIEW) {
      const lab = LABS.find((l) => l.ladders.includes(entry.ladder))
      expect(lab?.id).toBe(entry.lab)
    }
  })

  it('have a headline, a line to say and at least three traps', () => {
    for (const entry of REVIEW) {
      expect(entry.headline.length).toBeGreaterThan(20)
      expect(entry.sayIt.length).toBeGreaterThan(40)
      expect(entry.traps.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('quote the reference cap the agent lab uses', () => {
    expect(reviewFor('design/agent').sayIt).toContain(money(REFERENCE.cap))
  })

  it('refuse an unknown ladder', () => {
    expect(() => reviewFor('nope/nothing')).toThrow()
  })
})
