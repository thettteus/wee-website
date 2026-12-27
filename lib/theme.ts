/** How dark the page is, from 0 to 1. In between, its theme is changing (app/globals.css). */
export const dusk = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--theme')) / 100

/** The same for words, which change fast in the middle, or they would be as gray as the paper then. */
export const inked = (dark: number) => Math.min(1, Math.max(0, (dark - 0.36) * 3.6))

/** For what does not draw all the time: the theme has changed. */
export const onDusk = (does: () => void, signal: AbortSignal) =>
  document.documentElement.addEventListener('transitionend', ({ propertyName }) => propertyName === '--theme' && does(), { signal })

/** A color of the light theme, and what it is in the dark one. */
export type Pair = [light: string, dark: string]

export function between([light, dark]: Pair, at: number) {
  if (at <= 0 || at >= 1) return at <= 0 ? light : dark
  const [a, b] = [light, dark].map((color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)))
  return `rgb(${a.map((n, i) => Math.round(n + (b[i] - n) * at)).join(' ')})`
}
