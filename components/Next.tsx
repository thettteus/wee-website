import { REPOSITORY } from '@/lib/repository'
import { Mark, type State } from './Mark'
import s from './Next.module.css'

/** From docs/ROADMAP.md, with its own numbers. What works comes first for who hears or scrolls it. */
const lanes: { state: State; cards: [key: string, says: string, about: string, parts?: string[]][] }[] = [
  {
    state: 'Done',
    cards: [
      ['A1', 'Write one sentence, get a workflow', 'Assistant'],
      ['M2.22', 'When a run fails, go on from the step that failed', 'Recovery'],
      ['M2.5', 'It asks before it changes anything', 'Approvals'],
      ['M2.19', 'Send it back with a note, and it tries again', 'Approvals'],
      ['M2.4', 'It stops at your limit, and says which step and why', 'Limits'],
      ['M2.20', 'Local or hosted, each step has its own model', 'Models'],
      ['M2.14', 'Start small, and call a larger model only when it fails', 'Models'],
      ['M2.16', 'A pull request opens, and the work starts', 'GitHub'],
      ['E1', 'See if a change made it better, on answers you checked', 'Tests'],
      ['DX1', 'Put a workflow inside your own Go program', 'Library'],
    ],
  },
  {
    state: 'In progress',
    cards: [
      [
        'M2.23',
        'An assistant that knows your project',
        'Assistant',
        [
          'Reads your files, the diff and past runs first',
          'Shows its plan, and asks when in doubt',
          'Offers to test a step, then corrects it',
          'Remembers the notes you accept',
          'Shows what each request sends and costs',
          'Keeps conversations in the project, with search',
        ],
      ],
      [
        'ADR 0027',
        'Say yes once, for the next runs too',
        'Approvals',
        ['Asks again if the step does something else', 'You can take it back'],
      ],
    ],
  },
  {
    state: 'Backlog',
    cards: [
      ['M2.24', 'Commands that stay in their own folder', 'Security'],
      ['E3', 'Trial: teach a small model with answers you checked', 'Models'],
      ['E4', 'Put the model you trained to work, and go back if it is worse', 'Models'],
      ['A2', 'No key to paste, where your provider allows it', 'Accounts'],
      ['A3', 'Their tools in wee, and wee in your other AI tools', 'MCP'],
      ['E2', 'Find the cheapest model that passes your tests', 'Models'],
    ],
  },
]

/** A board, as the ones where this kind of work is planned: a lane for each state, and a card for each piece of work. */
export function Next() {
  return (
    <section className="section" id="next" aria-labelledby="next-title">
      <div className="head">
        <h2 id="next-title">What works today, and what is on its way.</h2>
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
              {cards.map(([key, says, about, parts]) => (
                <li key={key}>
                  {says}
                  {parts && (
                    <div role="list">
                      {parts.map((part) => (
                        <span key={part} role="listitem">
                          {part}
                        </span>
                      ))}
                    </div>
                  )}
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
