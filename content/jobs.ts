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

const terms = answer<{ breaks: unknown[] }>(contract, 'compare-clauses').breaks.length

/** The recorded jobs of the demo, in its order. */
export const jobs: {
  id: string
  name: string
  short: string
  run: Run
  /** What the guide says before the run, */
  starts: string
  /** when a command asks first, */
  command?: string
  /** and when the result waits. */
  waiting: string
}[] = [
  {
    id: 'pull-request',
    name: 'Review a pull request',
    short: 'Pull request',
    run: code as unknown as Run,
    starts: 'Reads a diff, your team’s rules and a checklist. Two AI steps check it at the same time, and a third writes the review.',
    waiting: `The review is ready: ${checks.length} lines to change, ${missing.length} things to add.`,
  },
  {
    id: 'bug-report',
    name: 'Turn a complaint into an issue',
    short: 'Bug report',
    run: bug as unknown as Run,
    starts: 'Reads a customer’s message and the server’s log, finds the error behind it, and writes an issue you can start on.',
    command: 'It wants to run awk, to keep only the errors of the log. A command runs only if you approve it.',
    waiting: `The issue is ready, with the steps and the error that came ${errors.times} times.`,
  },
  {
    id: 'release-notes',
    name: 'Write release notes',
    short: 'Release notes',
    run: notesRun as unknown as Run,
    starts: 'Reads the commits of a release, drops the chores, and writes the rest for the people who use it.',
    command: 'It wants to run awk, to sort the commits. A command runs only if you approve it.',
    waiting: `The notes are ready: ${notes.length} sentences for a changelog.`,
  },
  {
    id: 'contract-review',
    name: 'Check a contract',
    short: 'Contract',
    run: contract as unknown as Run,
    starts: 'Not only for code: reads a supplier’s agreement and your own terms, and writes what to ask for before you sign.',
    waiting: `The note is ready: ${terms} clauses to change, with the wording to ask for.`,
  },
]
