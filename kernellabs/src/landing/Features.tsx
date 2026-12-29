import { useEffect, useMemo, useRef, useState } from 'react'
import { CALLOUTS } from '../editor/Callout'
import { highlightCode } from '../pipelines/highlight'
import { Tex } from './Tex'

/** What you type on the left, what the editor makes of it on the right. */
const DEMOS = [
  { typed: 'a/b ', maths: '\\frac{a}{b}', caption: 'a/b then space' },
  { typed: 'sqrt(x)', maths: '\\sqrt{x}', caption: 'sqrt(x)' },
  { typed: 'theta ', maths: '\\theta', caption: 'theta then space' },
  { typed: '[1,2;3,4]', maths: '\\begin{pmatrix}1 & 2 \\\\ 3 & 4\\end{pmatrix}', caption: '[1,2;3,4]' },
  { typed: 'x <= y ', maths: 'x \\le y', caption: '<= then space' },
]

const CODE = `def riemann(f, a, b, n=8):
    """Midpoint Riemann sum."""
    dx = (b - a) / n
    mids = (a + (i + .5) * dx
            for i in range(n))
    return dx * sum(f(x)
                    for x in mids)

f = lambda x: x**3 - 3*x
print(riemann(f, -2, 2))   # 0.0`

const NOTES = [
  { type: 'definition', title: 'Derivative at a point', body: "f'(a) = \\lim_{h \\to 0} \\frac{f(a+h) - f(a)}{h}" },
  { type: 'theorem', title: 'Fundamental Theorem of Calculus', body: '\\int_a^b f(x)\\,dx = F(b) - F(a)' },
  { type: 'proof', title: 'Continuity at a means', body: '\\lim_{h \\to 0} f(a+h) = f(a)' },
] as const

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Types a shortcut character by character, then shows the equation it becomes. */
function TypingDemo() {
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState(() => (reduceMotion() ? DEMOS[0].typed.length : 0))
  const [visible, setVisible] = useState(true)
  const root = useRef<HTMLDivElement>(null)
  const demo = DEMOS[index]
  const done = typed >= demo.typed.length

  useEffect(() => {
    if (!root.current) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(root.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    if (!done) {
      const timer = window.setTimeout(() => setTyped((count) => count + 1), 85)
      return () => window.clearTimeout(timer)
    }
    const timer = window.setTimeout(() => {
      setTyped(reduceMotion() ? DEMOS[(index + 1) % DEMOS.length].typed.length : 0)
      setIndex((current) => (current + 1) % DEMOS.length)
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [index, typed, done, visible])

  return (
    <div ref={root} className="typing-demo" aria-label="Maths typing shortcuts">
      <div className="typing-line">
        <span className="mono typing-text">{done ? demo.typed.trimEnd() : demo.typed.slice(0, typed)}{!done && <span className="caret" aria-hidden="true" />}</span>
        <span className="typing-arrow" aria-hidden="true">→</span>
        {done ? <span className="typing-result"><Tex>{demo.maths}</Tex></span> : <span className="typing-blank" />}
      </div>
      <p className="mono muted">{demo.caption}</p>
    </div>
  )
}

/** Three illustrations of what a note feels like: typing maths, highlighted code, exam-ready blocks. */
export function Features() {
  const code = useMemo(() => highlightCode(CODE, 'python'), [])
  return (
    <section className="features" aria-label="What Vord does">
      <article className="feature">
        <h3>Type maths like text</h3>
        <p>Shortcuts turn plain typing into equations while you go. Backspace brings your text back; click an equation to edit it.</p>
        <TypingDemo />
      </article>
      <article className="feature">
        <h3>Code that reads like code</h3>
        <p>Code blocks run on CodeMirror with twenty languages, completion, bracket matching and syntax checks.</p>
        <pre className="code-sample"><code dangerouslySetInnerHTML={{ __html: code }} /></pre>
      </article>
      <article className="feature">
        <h3>Blocks that think</h3>
        <p>Definitions, theorems and proofs get their own callouts, with equations, collapsible bodies and problem blocks that keep hints behind a button.</p>
        <div className="mini-callouts">
          {NOTES.map(({ type, title, body }) => {
            const { Icon, color, label } = CALLOUTS[type]
            return (
              <div key={type} className="mini-callout" style={{ '--callout-color': color } as React.CSSProperties}>
                <strong><Icon size={14} aria-hidden="true" /> {label}{title && <span className="mini-title"> · {title}</span>}</strong>
                <Tex>{body}</Tex>
              </div>
            )
          })}
        </div>
      </article>
    </section>
  )
}
