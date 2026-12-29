import bug from './runs/bug-report.json' with { type: 'json' }
import contract from './runs/contract-review.json' with { type: 'json' }
import code from './runs/pull-request.json' with { type: 'json' }
import notesRun from './runs/release-notes.json' with { type: 'json' }
import type { Run } from '@/lib/run'

/** What a step of a run answered. */
const answer = <T>(run: { steps: { id: string }[] }, id: string) =>
  (run.steps.find((step) => step.id === id) as unknown as { output: T }).output

export const checks = answer<{ checks: { aRule: string; line: string; newLine: string; problem: string; verdict: string }[] }>(code, 'check-lines').checks.filter(
  ({ verdict }) => verdict === 'breaks',
)

export const { missing } = answer<{ missing: { aRule: string; toAdd: string }[] }>(code, 'find-gaps')

/** The team's rules and its checklist, by name. */
export const rules: { [name: string]: string } = Object.fromEntries(
  code.inputs
    .filter(({ name }) => name.endsWith('.md'))
    .flatMap(({ text }) => [...text.matchAll(/^- (.+?): (.+)$/gm)].map(([, name, rule]) => [name, rule])),
)

/** The new file of the pull request, line by line. */
export const file = code.inputs
  .find(({ name }) => name.endsWith('.diff'))!
  .text.split('\n')
  .filter((line) => /^\+(?!\+\+ )/.test(line))
  .map((line) => line.slice(1))

/** The commits of the release, as git prints them, */
export const commits = notesRun.inputs[0].text
  .trim()
  .split('\n')
  .map((line) => {
    const [, hash, kind, about] = line.match(/^(\S+) (\w+)(.*)$/)!
    return { hash, kind, about }
  })

/** those that a user would notice, */
export const told = ['feat', 'fix'].flatMap((kind) => commits.filter((commit) => commit.kind === kind))

/** and what each of these became. */
export const notes = notesRun.approval.payload
  .split('\n')
  .filter((line) => line.startsWith('- '))
  .map((line) => line.slice(2))

export const errors = answer<{ line: string; times: number }>(bug, 'match-the-log')

/** The title of the issue, and the steps that repeat the error. */
export const issue = bug.approval.payload.split('\n')[0].replace('# ', '')
export const repeat = bug.approval.payload.match(/^\d\. .+$/gm)!.map((line) => line.slice(3))

/** Each line of the log: its time, whether it is an error, and one with the text the step picked. */
export const log = bug.inputs
  .find(({ name }) => name === 'server.log.txt')!
  .text.trim()
  .split('\n')
  .map((line) => ({
    time: line.slice(11, 19),
    text: line.slice(21),
    error: line.includes(' ERROR '),
    mine: line.includes(errors.line),
  }))

/** The recorded runs of "A laptop is enough", in its order. The first three are also the cards above it. */
export const jobs: { id: string; short: string; run: Run }[] = [
  { id: 'pull-request', short: 'Pull request', run: code as unknown as Run },
  { id: 'bug-report', short: 'Bug report', run: bug as unknown as Run },
  { id: 'release-notes', short: 'Release notes', run: notesRun as unknown as Run },
  { id: 'contract-review', short: 'Contract', run: contract as unknown as Run },
]
