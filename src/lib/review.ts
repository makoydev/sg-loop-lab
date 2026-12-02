import { money, REFERENCE } from '@/modules/design/agent/model'
import type { LabId } from './lines'

/*
 * The last rung of every lab, as plain text: the headline insight, the traps,
 * and the sentence to say out loud. The labs render these in their Takeaway,
 * and the Review page puts all of them on one screen for the night before.
 */

export type ReviewEntry = {
  /** Hint-ladder id, which is also the route: `#/patterns/top-k`. */
  ladder: string
  lab: LabId
  /** Scenario name as its tab shows it. */
  scenario: string
  headline: string
  /** Inline `code` and **emphasis** are allowed (see <Rich>). */
  traps: string[]
  sayIt: string
}

export const REVIEW: ReviewEntry[] = [
  {
    ladder: 'patterns/rate-limiter',
    lab: 'patterns',
    scenario: 'Rate limiter',
    headline:
      "A rate limit is a promise about every window, not only the ones your clock happens to draw.",
    traps: [
      'Reaching for Redis before the single-node invariant is right.',
      'Not asking whether rejected requests should count against the limit.',
      'Comparing with < where <= is needed: the window quietly becomes W plus one tick.',
    ],
    sayIt:
      "I'll start from the invariant: the limiter must hold for any trailing window, not just aligned ones. The log gives me that exactly; if memory per key matters at our scale I'd trade to the two-counter approximation and tell you which way it errs.",
  },
  {
    ladder: 'patterns/top-k',
    lab: 'patterns',
    scenario: 'Top-K heap',
    headline:
      "Top-K is a gate, not a sort. Keep K values, and know only which of them is the smallest.",
    traps: [
      'A max-heap of everything: correct, and O(N) memory.',
      'Re-sorting the K kept values on every insert.',
      'Swapping with the larger child while sinking. It breaks the heap one level down.',
      'Not deciding what a tie with the gate means before you code it.',
    ],
    sayIt:
      "I'll keep a min-heap of size K. Its root is the weakest value still on the board, so each new item costs one comparison to reject and log K to admit. That is N log K time and K memory, and it never needs the whole stream.",
  },
  {
    ladder: 'patterns/race',
    lab: 'patterns',
    scenario: 'Flash-sale race',
    headline:
      "The bug is not a missing lock. It is the gap between checking and acting.",
    traps: [
      'Saying “add a lock” and stopping. The follow-up is always: what if the holder pauses?',
      'Releasing with a bare DEL. If your lock expired, you just deleted someone else’s.',
      'Trusting that stock never went negative. Two stale writes both set it to 0.',
      'Describing the race in general terms instead of naming the interleaving, step by step.',
    ],
    sayIt:
      "This is a check-then-act race: both workers can read 1 before either writes. I'd remove the gap with a single conditional update and check the rows affected. If I need a distributed lock for something the database can't express, I'd treat it as a lease and have storage reject stale fencing tokens, because a paused holder cannot know its lease expired.",
  },
  {
    ladder: 'patterns/evolving',
    lab: 'patterns',
    scenario: 'The requirement changed',
    headline:
      "Part 1 is not graded on Part 1. It is graded on what Part 2 costs you.",
    traps: [
      'Going silent to type faster when the requirement changes.',
      'Defending the Part 1 design instead of changing it.',
      'Floats for money.',
      'Building for requirements nobody has stated.',
    ],
    sayIt:
      "Before I write this: are amounts integer cents, and how should a fee round? I'll keep the fees in a table with one small function over it, so if the pricing rules change I'm editing data, not control flow.",
  },
  {
    ladder: 'bugbash/refunds',
    lab: 'bugbash',
    scenario: 'Idempotent refunds',
    headline:
      'The assistant wrote code that describes idempotency. Your job was to check whether anything enforces it.',
    traps: [
      'Approving because the tests pass. They send one request at a time.',
      'Typing "fix the bug" and merging what comes back.',
      'Spending your flags on style while the money path goes unread.',
    ],
    sayIt:
      'Before I look at style I want to trace the money: where the key is read, where the refund is sent, where the key is written, and what a second request could do in between.',
  },
  {
    ladder: 'bugbash/agent',
    lab: 'bugbash',
    scenario: 'The refund agent',
    headline:
      'The model is a component that can be talked into things. Put every guarantee somewhere it cannot be talked out of.',
    traps: [
      'Accepting a longer system prompt as a security fix.',
      'Reviewing the agent loop and skipping the retriever.',
      'Calling a retry loop "error handling" without asking what it repeats.',
    ],
    sayIt:
      'I treat everything the model reads as untrusted and everything it emits as a request. So I want to see where that request is authorised in code: whose order, how much, and who approves above the cap.',
  },
  {
    ladder: 'bugbash/cache',
    lab: 'bugbash',
    scenario: 'The driver cache',
    headline:
      'A cache is a second source of truth that fails differently from the first. Review it at the moments the two disagree: on a miss, on an error, and at its size limit.',
    traps: [
      'Checking only the happy path of a cache: hit, miss, done.',
      'Reading `return []` in a catch block as safe.',
      'Fixing the leak with a timer and leaving the key alone.',
    ],
    sayIt:
      'For any cache I ask three things: what happens when many callers miss at once, how many distinct keys can exist, and what gets stored when the source fails.',
  },
  {
    ladder: 'design/flash-sale',
    lab: 'design',
    scenario: 'Flash sale at midnight',
    headline:
      "You cannot out-scale 600,000 people who all want the same 5,000 rows. You can only decide where they hear no.",
    traps: [
      'Listing load balancer, service, cache and database before saying what is scarce.',
      'Answering scale with “add autoscaling”. It reacts in a minute; the spike is over in ten seconds.',
      'Reaching for a distributed lock when one atomic statement decides the same thing.',
      'Treating a client timeout as if the order had been rolled back.',
    ],
    sayIt:
      "The scarce thing is 5,000 rows, so I will build a funnel: the page from a CDN, a waiting room that admits only what the stack can take, one atomic decrement to decide who gets a unit, and a queue so the database is written at its own pace. Then I will tell you what that costs per order, and the four alerts that tell me it is failing.",
  },
  {
    ladder: 'design/agent',
    lab: 'design',
    scenario: 'The refund agent',
    headline:
      "Decide what the agent may do alone, enforce it in code outside the model, and governance becomes a description of your architecture.",
    traps: [
      'Opening with the frameworks. Lead with the mechanism, then name the dimension it serves.',
      'Calling guardrails the control for money movement. They are probabilistic. The limit has to be deterministic.',
      'Saying a human approves everything without doing the arithmetic on the queue.',
      'Describing either document as law, or quoting this app instead of the source.',
    ],
    sayIt: `I'd treat autonomy as a budget. Under ${money(REFERENCE.cap)} the agent pays on its own, because a gateway outside the model checks the fee against the customer's record and enforces that number. Above it a named reviewer decides, and I've sized the cap so they can read what they approve. That is also my answer to the risk committee: it bounds the risk upfront, keeps a person accountable, puts the controls in code, and tells the customer what they are talking to.`,
  },
  {
    ladder: 'translator/opening',
    lab: 'translator',
    scenario: 'The first 90 seconds',
    headline:
      "Order is the message. Say what you built before you say what you hold.",
    traps: [
      'Reciting the CV top to bottom: it lists credentials first, so you do too.',
      '“Stakeholder management” as a claim. Show it through a migration you led instead.',
      'Running long. Past ninety seconds the panel stops listening and starts waiting.',
    ],
    sayIt:
      "I hold a PMP and I am finishing CPMAI. In practice that means I plan a risky change the way I would plan a drill: staged, reversible, with a number that tells us to stop.",
  },
  {
    ladder: 'translator/mixer',
    lab: 'translator',
    scenario: 'The answer mixer',
    headline:
      "A senior answer is a decision, the mechanism that made it safe, a number, and what it cost.",
    traps: [
      'Process artefacts as the subject of the sentence: the register, the committee, the plan.',
      'Altitude without mechanism. It sounds senior and cannot be probed, so it scores nothing.',
      'A result with no cost attached, or a lesson that is a document rather than a habit.',
    ],
    sayIt:
      "I decided X. The mechanism was Y. It moved the number from A to B, and it cost us C. Next time I would do D earlier.",
  },
]

const BY_LADDER = new Map(REVIEW.map((entry) => [entry.ladder, entry]))

/** The review text for one hint ladder. Throws on an unknown id. */
export function reviewFor(ladder: string): ReviewEntry {
  const entry = BY_LADDER.get(ladder)
  if (!entry) throw new Error(`No review entry for ${ladder}`)
  return entry
}
