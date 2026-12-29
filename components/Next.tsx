import { REPOSITORY } from '@/lib/repository'
import { Mark, type State } from './Mark'
import s from './Next.module.css'

/** From docs/ROADMAP.md and the plans and decisions behind it, with their own numbers. What works comes first for who
 *  hears or scrolls it. */
const lanes: { state: State; cards: [key: string, title: string, about: string, says: string | string[]][] }[] = [
  {
    state: 'Done',
    cards: [
      ['A1', 'Describe it, get a workflow', 'Assistant', 'You review every change before you save it. A draft never runs on its own.'],
      ['M2.23', 'An assistant that looks first', 'Assistant', 'If you allow it, it reads your files, changes and past runs before it answers.'],
      ['ADR 0022', 'Test one step on its own', 'Tests', 'It takes the results of an earlier run, so the steps before it do not run again.'],
      ['M2.22', 'From failure to fix', 'Recovery', 'Go on from the step that failed, or ask AI to correct it. Finished steps are kept.'],
      ['M2.5', 'It asks before it acts', 'Approvals', 'Before it writes a file or runs a command, it stops and shows you.'],
      ['M2.19', 'Send it back with a note', 'Approvals', 'The step tries again with your note, up to three times, and asks you again.'],
      ['M2.4', 'Errors that say what to fix', 'Limits', 'A limit reached, a timeout, a missing file: it names the step and the likely fix.'],
      ['M2.20', 'Runs on your own model', 'Models', 'Use one from your computer, and swap it for one run without editing the workflow.'],
      ['M2.14', 'Compare models on your runs', 'Models', 'It tries past inputs on other models, and names the cheapest that passes.'],
      ['M2.16', 'Starts when GitHub moves', 'GitHub', 'While wee is open, a new pull request, issue or failed check starts a run.'],
      ['E1', 'Tests made from your runs', 'Tests', 'Correct past answers once, then check each change against them.'],
      ['DX1', 'The same engine, in Go', 'Library', 'Write a workflow in your own program or in a file. Both run the same way.'],
    ],
  },
  {
    state: 'In progress',
    cards: [
      [
        'M2.26',
        'Templates that do real work',
        'Templates',
        [
          'Answers from your docs, with the line behind each fact',
          'Research from papers for and against',
          'An API’s flaws, found in requests you recorded',
          'Three solutions that never saw each other, compared',
        ],
      ],
      [
        'M2.25',
        'Try it without installing',
        'Browser',
        ['Opens in your own GitHub account', 'Comes with a small project to try', 'Plays a recorded run if you have no key'],
      ],
      [
        'ADR 0027',
        'Approve once, for later runs',
        'Approvals',
        ['Covers one step doing the same thing', 'Asks again if it would do something else', 'You can take it back'],
      ],
    ],
  },
  {
    state: 'Backlog',
    cards: [
      ['M2.24', 'Commands kept in their folder', 'Security', 'They cannot read your private folders, or use the network unless you allow it.'],
      ['E3', 'A small model, taught by you', 'Models', 'A trial: train it on answers you checked, and see if it does better on new ones.'],
      ['E4', 'Put your own model to work', 'Models', 'Use the model you trained in a step. You approve the change, and can undo it.'],
      ['A2', 'No key to paste', 'Accounts', 'Connect an account where the provider allows it. Keys still work.'],
      ['A3', 'MCP, in both directions', 'MCP', 'Outside tools in your steps, and your workflows in other AI apps.'],
      ['E2', 'Change models on evidence', 'Models', 'It proposes a change with its quality, cost and speed. You approve it, or go back.'],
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
              {cards.map(([key, title, about, says]) => (
                <li key={key}>
                  {title}
                  {typeof says === 'string' ? (
                    <div>{says}</div>
                  ) : (
                    <div role="list">
                      {says.map((part) => (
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
