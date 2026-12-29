import api from './runs/api-security-review.json' with { type: 'json' }
import docs from './runs/ask-your-docs.json' with { type: 'json' }
import research from './runs/deep-research.json' with { type: 'json' }
import ways from './runs/three-ways.json' with { type: 'json' }
import { seconds } from '../lib/run.ts'

interface Recorded {
  steps: { id: string; startMs: number; endMs: number | null }[]
  approval?: { what: string }
}

/** What a step of a run answered. */
const answer = <T>(run: { steps: { id: string }[] }, id: string) =>
  (run.steps.find((step) => step.id === id) as unknown as { output: T }).output

/** How long the run worked. A step that asks waits for a person from its start. */
const worked = ({ steps, approval }: Recorded) => seconds(Math.max(...steps.map(({ startMs, endMs }, i) => (approval && i === steps.length - 1 ? startMs : (endMs ?? 0)))))

const { decision } = answer<{ decision: string }>(ways, 'decide')
const { days } = answer<{ days: number }>(ways, decision)
const { checks } = answer<{ checks: { claim: string; place: string }[] }>(docs, 'check-citations')
const facts = new Set(checks.map(({ claim }) => claim)).size
const { confirmed } = answer<{ confirmed: string[] }>(api, 'report')
const { findings } = answer<{ findings: { side: string }[] }>(research, 'synthesize')
const on = (side: string) => findings.filter((finding) => finding.side === side).length

/** The templates of wee that the demo plays, in its order. The first one starts by itself, and it is the one that asks. */
export const demo: {
  id: string
  name: string
  /** What the guide says before the run, */
  starts: string
  /** when the result waits for a person, if it does, */
  waiting?: string
  /** and at the end. */
  done: string
  /** The step with what to read, if it is not the last one. */
  answer?: string
  worked: string
}[] = [
  {
    id: 'three-ways',
    name: 'Three Ways',
    starts: 'Three AI steps solve the same problem without seeing each other. A fourth compares them by your criteria.',
    waiting: `The decision is ready: the ${decision.replace('-', ' ')}, ${days} days of work.`,
    done: `Saved as ${ways.approval.what}.`,
    worked: worked(ways),
  },
  {
    id: 'ask-your-docs',
    name: 'Ask Your Docs',
    starts: 'Answers a question from a folder of documents. It searches them, answers from what it found, and checks each quote.',
    done: `${facts} statements, each with its line in ${checks[0].place.split(':')[0]}.`,
    answer: 'answer',
    worked: worked(docs),
  },
  {
    id: 'api-security-review',
    name: 'API Security Review',
    starts: 'Looks for who can open what is not theirs. It reads an API’s description and recorded requests, and sends nothing to the API.',
    done: `${confirmed.length} flaws confirmed of the 3 in the example. This small model missed one.`,
    worked: worked(api),
  },
  {
    id: 'deep-research',
    name: 'Deep Research',
    starts: 'Searches real papers for and against an answer, and a second AI step checks each finding before the report.',
    done: `${on('yes')} findings for and ${on('no')} against, with links to the papers.`,
    worked: worked(research),
  },
]
export type Demos = typeof demo
