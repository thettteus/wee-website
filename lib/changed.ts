/** A line and the one that takes its place, cut where they differ: what both
 *  start with, what goes away, what comes in, and what both end with. */
export function changed(line: string, newLine: string) {
  const shorter = Math.min(line.length, newLine.length)
  let from = 0
  while (from < shorter && line[from] === newLine[from]) from++
  let end = 0
  while (end < shorter - from && line.at(-1 - end) === newLine.at(-1 - end)) end++
  return [
    line.slice(0, from),
    line.slice(from, line.length - end),
    newLine.slice(from, newLine.length - end),
    line.slice(line.length - end),
  ]
}
