import type { JSONContent } from '@tiptap/core'
import { textToBlocks } from '../editor/aiText'

export type Topic = 'derivative' | 'integral' | 'limit'

export interface PracticeProblem {
  id: string
  topic: Topic
  title: string
  level: 'Core' | 'Stretch'
  /** The situation, as prose with `$maths$`. */
  story?: string
  /** The question, as prose with `$maths$`. */
  statement: string
  /** One line: the method, shown as a Tip callout in the note. */
  method: string
  hints: string[]
  /** Worked lines with `$maths$`; `$$…$$` lines become display equations. */
  solution: string[]
  answer: string
  /** Self-check items for the note's problem block. */
  checks?: string[]
}

export const PRACTICE: PracticeProblem[] = [
  {
    id: 'ladder',
    topic: 'derivative',
    title: 'The sliding ladder',
    level: 'Core',
    story: 'A $5$ m ladder leans against a vertical wall. Its base slides away from the wall at $0.4$ m/s.',
    statement: 'How fast is the top of the ladder sliding down the wall when the base is $3$ m from the wall?',
    method: 'Related rates: relate the quantities, differentiate in time, then substitute the instant.',
    hints: [
      'The ladder keeps its length, so $x^2 + y^2 = 25$ at every moment.',
      'Differentiate that equation with respect to time $t$, then put in $x = 3$.',
    ],
    solution: [
      'Differentiate $x^2 + y^2 = 25$ in $t$: $2x\\,\\dfrac{dx}{dt} + 2y\\,\\dfrac{dy}{dt} = 0$.',
      'When $x = 3$, $y = \\sqrt{25 - 9} = 4$ and $\\dfrac{dx}{dt} = 0.4$.',
      'So $\\dfrac{dy}{dt} = -\\dfrac{x}{y}\\dfrac{dx}{dt} = -\\dfrac{3}{4}(0.4) = -0.3$.',
    ],
    answer: '$0.3$ m/s downwards',
    checks: ['Wrote the constraint equation', 'Differentiated with respect to $t$', 'Substituted before solving'],
  },
  {
    id: 'pen',
    topic: 'derivative',
    title: 'The largest pen',
    level: 'Core',
    story: 'A farmer has $120$ m of fencing for a rectangular pen against a straight river. The river side needs no fence.',
    statement: 'Which dimensions give the largest area, and what is that area?',
    method: 'Optimisation: one constraint, one variable, differentiate, check the second derivative.',
    hints: [
      'If the side along the river is $L$, the two other sides use the rest: $2W + L = 120$.',
      'Write the area in terms of $W$ alone, then set its derivative to zero.',
    ],
    solution: [
      '$L = 120 - 2W$, so $A(W) = W(120 - 2W) = 120W - 2W^2$.',
      '$A\'(W) = 120 - 4W = 0$ gives $W = 30$, so $L = 60$.',
      '$A\'\'(W) = -4 < 0$, a maximum: $A = 30 \\times 60 = 1800\\ \\text{m}^2$.',
    ],
    answer: '$30$ m by $60$ m, giving $1800\\ \\text{m}^2$',
    checks: ['Reduced to one variable', 'Solved $A\'(W) = 0$', 'Checked that it is a maximum'],
  },
  {
    id: 'parabola',
    topic: 'integral',
    title: 'Area under a parabola',
    level: 'Core',
    statement: 'Find the area between $y = 6x - x^2$ and the $x$-axis from $x = 0$ to $x = 6$.',
    method: 'Definite integral: find an antiderivative, then evaluate it at the bounds.',
    hints: [
      'The curve meets the axis at $x = 0$ and $x = 6$ and is positive in between.',
      'An antiderivative of $6x - x^2$ is $3x^2 - \\dfrac{x^3}{3}$.',
    ],
    solution: [
      '$$A = \\int_0^6 (6x - x^2)\\,dx = \\left[3x^2 - \\frac{x^3}{3}\\right]_0^6$$',
      '$A = (108 - 72) - 0 = 36$.',
    ],
    answer: '$36$ square units',
    checks: ['Found an antiderivative', 'Subtracted the lower bound value'],
  },
  {
    id: 'distance',
    topic: 'integral',
    title: 'Distance from velocity',
    level: 'Stretch',
    story: 'A particle moves along a line with velocity $v(t) = 3t^2 - 12t + 9$ m/s.',
    statement: 'How far does it travel during the first $4$ seconds?',
    method: 'Total distance integrates speed; split the interval wherever the velocity changes sign.',
    hints: [
      'Distance is the integral of speed $|v(t)|$, not of $v(t)$.',
      '$v(t) = 3(t - 1)(t - 3)$, so the velocity changes sign at $t = 1$ and $t = 3$.',
    ],
    solution: [
      '$$\\int_0^1 v\\,dt = 4, \\qquad \\int_1^3 v\\,dt = -4, \\qquad \\int_3^4 v\\,dt = 4$$',
      'Distance $= |4| + |-4| + |4| = 12$ m. The displacement would be only $4$ m.',
    ],
    answer: '$12$ m',
    checks: ['Split at the sign changes', 'Integrated $|v(t)|$ on each piece'],
  },
  {
    id: 'sine',
    topic: 'limit',
    title: 'A sine ratio',
    level: 'Core',
    statement: 'Evaluate $\\lim_{x \\to 0} \\dfrac{\\sin 3x}{x}$.',
    method: 'Limits: match a standard limit by multiplying and dividing by the same factor.',
    hints: [
      'Use the standard limit $\\lim_{u \\to 0} \\dfrac{\\sin u}{u} = 1$.',
      'Write $\\dfrac{\\sin 3x}{x} = 3 \\cdot \\dfrac{\\sin 3x}{3x}$.',
    ],
    solution: [
      '$\\dfrac{\\sin 3x}{x} = 3 \\cdot \\dfrac{\\sin 3x}{3x} \\to 3 \\cdot 1 = 3$ as $x \\to 0$.',
    ],
    answer: '$3$',
    checks: ['Named the standard limit', 'Rewrote to match it'],
  },
  {
    id: 'epsilon',
    topic: 'limit',
    title: 'An ε–δ proof',
    level: 'Stretch',
    statement: 'Prove from the definition that $\\lim_{x \\to 2} (3x - 1) = 5$.',
    method: 'ε–δ proofs: scratch work to find δ in terms of ε, then write the proof forwards.',
    hints: [
      'Begin with "Let $\\varepsilon > 0$". You need $|f(x) - L| < \\varepsilon$ whenever $0 < |x - a| < \\delta$.',
      '$|(3x - 1) - 5| = 3|x - 2|$, so $\\delta = \\varepsilon/3$ should work.',
    ],
    solution: [
      'Let $\\varepsilon > 0$ and choose $\\delta = \\varepsilon/3$.',
      'If $0 < |x - 2| < \\delta$, then $|(3x - 1) - 5| = |3x - 6| = 3|x - 2| < 3\\delta = \\varepsilon$.',
      'Hence $\\lim_{x \\to 2}(3x - 1) = 5$. $\\blacksquare$',
    ],
    answer: 'Proved with $\\delta = \\varepsilon/3$',
    checks: ['Began with "Let ε > 0"', 'Chose δ before using it', 'Showed the implication for every x in the window', 'Ended with a conclusion'],
  },
]

export const TOPICS: Record<Topic, string> = { derivative: 'Derivative', integral: 'Integral', limit: 'Limit' }

/** The note a problem opens as: the story, the method, then a problem block with hints and a solution. */
export function practiceNote(problem: PracticeProblem): JSONContent {
  return {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: problem.title }] },
      ...textToBlocks([problem.story, problem.statement].filter(Boolean).join('\n')),
      {
        type: 'callout',
        attrs: { type: 'tip', title: 'Method', collapsible: false, open: true },
        content: textToBlocks(problem.method),
      },
      {
        type: 'problem',
        attrs: {
          problem: {
            statement: problem.statement,
            hints: problem.hints,
            solution: problem.solution.join('\n'),
            checks: problem.checks ?? [],
            attempt: '',
            checkedChecks: [],
          },
        },
      },
    ],
  }
}
