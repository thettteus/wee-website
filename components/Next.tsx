import { REPOSITORY } from '@/lib/repository'
import { Mark, type State } from './Mark'
import s from './Next.module.css'

/** From docs/ROADMAP.md, with its own numbers. What works comes first for who hears or scrolls it. */
const lanes: { state: State; cards: [key: string, says: string, about: string][] }[] = [
  {
    state: 'Done',
    cards: [
      ['A1', 'Draft a workflow from one sentence', 'Assistant'],
      ['M2.5', 'Ask before a step changes something', 'Approvals'],
      ['M2.4', 'Stop at a limit, and say which step and why', 'Limits'],
      ['M2.20', 'Use a local or a hosted model in each step', 'Models'],
      ['M2.14', 'Compare models, or try a larger one when an answer fails', 'Models'],
      ['M2.16', 'Start on a new pull request, issue or failed check', 'GitHub'],
      ['E1', 'Test a change against answers you reviewed', 'Tests'],
      ['DX1', 'Run a workflow from your own Go program', 'Library'],
    ],
  },
  {
    state: 'In progress',
    cards: [['ADR 0027', 'Approve a step once, for its next runs too', 'Approvals']],
  },
  {
    state: 'Backlog',
    cards: [
      ['E3', 'Trial: train a small model on answers you checked', 'Models'],
      ['A2', 'Connect an account, where a provider allows it', 'Models'],
      ['A3', 'Use wee from other AI tools, and their tools in a workflow', 'MCP'],
      ['E7', 'Run a step once for each file in a list', 'Steps'],
    ],
  },
]

/** A board, as the ones where this kind of work is planned: a lane for each state, and a card for each piece of work. */
export function Next() {
  return (
    <section className="section" id="next" aria-labelledby="next-title">
      <div className="head">
        <h2 id="next-title">What works, and what comes next.</h2>
        <p className="lede">
          The backlog is in order, with no dates. <a href={`${REPOSITORY}/blob/main/docs/ROADMAP.md`}>The full roadmap</a>{' '}
          also lists what was dropped, and why.
        </p>
      </div>
      <div className={`out ${s.board}`}>
        {lanes.map(({ state, cards }) => (
          <section key={state} aria-label={state}>
            <h3>
              {state} <span>{cards.length}</span>
            </h3>
            <ul>
              {cards.map(([key, says, about]) => (
                <li key={key}>
                  {says}
                  <p>
                    <Mark state={state} />
                    <code>{key}</code>
                    <small>{about}</small>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  )
}
