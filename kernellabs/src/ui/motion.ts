import { gsap } from 'gsap'

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Small, restrained animation helpers built on GSAP. Every helper is a no-op when the
 * visitor asks for reduced motion, so animations never fight the OS preference.
 */

/** Fade-and-rise used for page and panel entrances. */
export function fadeUp(target: Element | Element[] | string, vars: gsap.TweenVars = {}) {
  if (reducedMotion()) return
  gsap.fromTo(
    target,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', overwrite: 'auto', ...vars },
  )
}

/** Gentle stagger for lists (task rows, nav sections, cards). */
export function staggerIn(target: Element | Element[] | string, vars: gsap.TweenVars = {}) {
  if (reducedMotion()) return
  gsap.fromTo(
    target,
    { opacity: 0, y: 6 },
    { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out', stagger: 0.035, overwrite: 'auto', ...vars },
  )
}

/** Pop used by dialogs, palette and floating panels. */
export function popIn(target: Element | Element[] | string, vars: gsap.TweenVars = {}) {
  if (reducedMotion()) return
  gsap.fromTo(
    target,
    { opacity: 0, scale: 0.97, y: -6 },
    { opacity: 1, scale: 1, y: 0, duration: 0.24, ease: 'power3.out', overwrite: 'auto', ...vars },
  )
}

/** Highlight flash when a row or item changes status. */
export function pulse(target: Element | Element[] | string, vars: gsap.TweenVars = {}) {
  if (reducedMotion()) return
  gsap.fromTo(
    target,
    { backgroundColor: 'rgba(93, 148, 255, 0.22)' },
    { backgroundColor: 'rgba(93, 148, 255, 0)', duration: 0.5, ease: 'power1.out', overwrite: 'auto', ...vars },
  )
}

export { gsap }
