/** What was kept of a recorded run (content/runs/*.json). Times count from its
 *  start, in ms. */
export interface Run {
  id: string
  inputs: { name: string; text: string }[]
  steps: { id: string; title: string; kind: string; startMs: number; endMs: number | null }[]
  /** What the last step was going to do, and waited to be allowed. */
  approval: { what: string; payload: string }
  /** What came back after a note, in runs of their own. */
  revisions: { feedback: string; newPayload: string; ms: number }[]
}

/** "< 1 s", "21.4 s". */
export const seconds = (ms: number) => (ms < 1000 ? '< 1\u00a0s' : `${(ms / 1000).toFixed(1)}\u00a0s`)

/** How long a step of the run took. */
export function took(run: Run, id: string) {
  const { startMs, endMs } = run.steps.find((step) => step.id === id)!
  return seconds((endMs ?? startMs) - startMs)
}

/** How long the run worked, without the time it waited for a person. */
export const worked = (run: Run) => seconds(run.steps.at(-1)!.startMs)
