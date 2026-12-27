'use client'

import { memo, useRef, useState } from 'react'
import issue from '@/content/runs/issue-triage.json' with { type: 'json' }
import type { Draft } from '@/content/draft'
import { passed, useStill, useTurns } from '@/lib/turns'
import { Yaml } from './Code'
import { Icon, type IconName } from './Icon'
import f from './File.module.css'
import s from './Ways.module.css'

/** Three ways to make one workflow. Each is a scene in the look and the words of the app, and a function of its time. */
const ways = [
  { name: 'Say it', says: 'One sentence, and a model drafts the steps. Qwen3 4B wrote this draft in 23 s on a laptop, for $0. It plays faster here.' },
  { name: 'Draw it', says: 'Pick what happens next from a list. The new step uses the label from Classify.' },
  { name: 'Write it', says: 'The same three steps as a file, and what wee prints when it runs them in a terminal.' },
]

const count = new Intl.NumberFormat('en')
const duration = (ms: number) => (ms < 1000 ? '< 1s' : `${Math.round(ms / 1000)}s`)

/** ms between two moments of a scene, and between two letters that someone types. */
const TICK = 33
const LETTER = 26

// ---- Say it ----

/** The recorded answer plays this much faster. */
const SPEED = 4

/** When someone sends the sentence, the draft is there, and it is saved, in ms. */
function talk({ ask, took }: Draft) {
  const sends = 700 + ask.length * LETTER + 450
  const drafted = sends + took / SPEED
  return { sends, drafted, makes: drafted + 3400, made: drafted + 3700 }
}

/** The parts of the draft, as the app lists them. */
const parts = [
  ['Budget', 'up to $0.05, 8000 tokens, 60s, 1 retry per step'],
  ['Read Issue', 'Tool: uses filesystem'],
  ['Save Label', 'Approval: asks for approval before it runs: write 17 bytes to triage-label.txt'],
  ['Classify', 'New instructions, goal of the answer, rules for the answer, success criteria, answer'],
  ['Order of the steps', '2 connections'],
  ['Inputs', '1 input'],
]

/** The app's assistant, from an empty box to a saved workflow. */
const Chat = memo(function Chat({ draft, t, on }: { draft: Draft; t: number; on: boolean }) {
  const { ask, model, text, first, took, says, reply, tokens, cost } = draft
  const { sends, drafted, makes, made } = talk(draft)
  const real = Math.min(took, (t - sends) * SPEED)
  const sent = real >= 0
  const done = t >= drafted
  const saved = t >= made
  const wrote = Math.round(Math.max(0, (real - first) / (took - first)) * text.length)
  const typed = sent ? '' : ask.slice(0, Math.max(0, (t - 700) / LETTER))
  const what = says.findLast(([from]) => from <= wrote)?.[1] ?? 'the answer'
  const replied = reply.slice(0, Math.max(0, wrote - text.indexOf(reply)))

  return (
    <div className={`${s.panel} ${s.chat}`} data-on={on} data-sent={sent} data-saved={saved} aria-hidden="true">
      <p className={s.name}>
        <Icon name="ai" />
        <b>AI assistant</b>
        <small>{saved ? 'Issue Triage' : 'New workflow'}</small>
      </p>

      <div className={s.thread}>
        <div data-empty={!sent}>
          {!sent && (
            <p className={s.intro}>
              <b>What should the workflow do?</b>
              Describe it, and AI writes the steps, instructions, success criteria and limits.
            </p>
          )}
          {sent && (
            <p className={s.request}>
              <small>New workflow</small>
              {ask}
            </p>
          )}
          {sent && (
            <div className={s.trace}>
              <p>
                {done ? 'Worked for' : <b>{wrote ? `Writing ${what}` : `Waiting for ${model}`}</b>} {duration(real)}
                {done && (
                  <small>
                    {count.format(tokens)} tokens, ${cost.toFixed(2)}
                  </small>
                )}
              </p>
              {!done && (
                <ol>
                  <li data-done>
                    Sent to {model}: workflow <small>{count.format(draft.sent)} chars</small>
                  </li>
                  <li data-done={wrote > 0}>
                    {wrote ? 'First words' : 'Waiting for the first words'} <small>{duration(Math.min(first, real))}</small>
                  </li>
                  {wrote > 0 && (
                    <li>
                      Writing {what} <small>{count.format(wrote)} chars</small>
                    </li>
                  )}
                </ol>
              )}
              {!done && wrote > 0 && (
                <pre>
                  <span>{text.slice(0, wrote)}</span>
                </pre>
              )}
            </div>
          )}
          {replied && <p>{replied}</p>}
          {done && !saved && (
            <dl className={s.draft}>
              <div>
                <dt>Draft</dt>
                <dd>Not saved yet</dd>
              </div>
              {parts.map(([name, what], i) => (
                <div key={name} hidden={t < drafted + 300 + i * 160}>
                  <dt>{name}</dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          )}
          {saved && (
            <p className={s.saved}>
              Saved as a new version <small>{parts.length} parts changed</small>
            </p>
          )}
        </div>
      </div>

      <div className={s.compose}>
        {done && !saved && (
          <p className={s.decide}>
            <span>See changes</span>
            <span>Discard</span>
            <b data-pressed={t >= makes}>Create</b>
          </p>
        )}
        <div className={s.box}>
          <p>
            <i data-kind="tool">
              <Icon name="tool" />
            </i>
            {saved ? 'Changes' : 'Creates'} <b>{saved ? 'all of Issue Triage' : 'a new workflow'}</b>
          </p>
          <p className={s.text} data-typing={typed !== ''}>
            {typed || <span>{saved ? 'Ask for a change' : done ? 'Ask for another change to this draft' : 'Describe the workflow'}</span>}
          </p>
          <p>
            <small>{model}</small>
            <i className={s.send} data-pressed={t >= sends - 160 && !sent} data-state={sent && !done ? 'stop' : typed ? 'send' : ''}>
              {sent && !done ? <span /> : <Icon name="up" />}
            </i>
          </p>
        </div>
      </div>
    </div>
  )
})

// ---- Draw it ----

const COMMAND = 'gh issue edit 1042 --add-label ${classify.label}'

/** When the list opens, a step is chosen, someone types its command, and its settings close. */
const opens = 1000
const chooses = 2900
const adds = 3200
const types = 4200
const closes = types + COMMAND.length * 1.5 * LETTER + 1100

const cards: { name: string; kind: IconName; type: string; does: string }[] = [
  { name: 'Read Issue', kind: 'files', type: 'Files', does: 'Read run input issueFile' },
  { name: 'Classify', kind: 'ai', type: 'AI step', does: 'Classify the issue in the preceding step’s output.' },
  { name: 'Save Label', kind: 'files', type: 'Files', does: 'Write triage-label.txt' },
  { name: 'Run Command', kind: 'terminal', type: 'Terminal', does: '' },
]

/** The steps on the canvas. The last one is there only in the second scene. */
function Flow({ steps, shift, pressed, command }: { steps: number; shift: 'beside' | 'list' | 'after' | 'whole'; pressed: boolean; command: string }) {
  return (
    <ol className={s.flow} data-shift={shift} aria-hidden="true">
      {cards.map(({ name, kind, type, does }, i) => (
        <li key={name} className={kind === 'ai' ? 'flip' : undefined} data-kind={kind} data-on={i < steps} data-new={i === 3 && shift === 'after'}>
          <i>
            <Icon name={kind} />
          </i>
          <b>{name}</b>
          <small>{type}</small>
          <p>{does || command || <em>Type the command</em>}</p>
          {i === steps - 1 && (
            <span data-pressed={pressed}>
              <Icon name="plus" />
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}

/** The first steps of the app's list. */
const list: [group: string, actions: [icon: IconName, name: string, hint: string][]][] = [
  ['AI', [['ai', 'AI step', 'A model reads, decides or writes']]],
  [
    'Files',
    [
      ['files', 'Read a file', 'Pass its text to the next step'],
      ['files', 'Write a file', 'Save text or a result'],
      ['files', 'List a folder', 'See what files are there'],
    ],
  ],
  [
    'Commands and web',
    [
      ['terminal', 'Run a command', 'Tests, linters, scripts'],
      ['http', 'Get from a URL', 'Read a page or an API'],
      ['http', 'Send to a URL', 'Post data to an API or webhook'],
    ],
  ],
]

const Picker = ({ on, at }: { on: boolean; at?: string }) => (
  <div className={`${s.panel} ${s.picker}`} data-on={on} aria-hidden="true">
    <p>What should happen next?</p>
    <small>
      After <b>Save Label</b>
    </small>
    {list.map(([group, actions]) => (
      <ul key={group}>
        <li>{group}</li>
        {actions.map(([icon, name, hint]) => (
          <li key={name} data-here={name === at}>
            <i data-kind={icon}>
              <Icon name={icon} />
            </i>
            <b>{name}</b>
            <small>{hint}</small>
          </li>
        ))}
      </ul>
    ))}
  </div>
)

const Settings = ({ on, command }: { on: boolean; command: string }) => (
  <div className={`${s.panel} ${s.settings}`} data-on={on} aria-hidden="true">
    <p className={s.name}>
      <i data-kind="terminal">
        <Icon name="terminal" />
      </i>
      <b>Run Command</b>
      <small>Terminal</small>
    </p>
    <p>
      <b>Command</b>
      <code data-typing={command !== '' && command !== COMMAND}>{command || <span>npm test</span>}</code>
      One program and its arguments. Pipes and && do not work here; put them in a script.
    </p>
  </div>
)

// ---- Write it ----

const lines = issue.file.trimEnd().split('\n')
/** When the file is written and the terminal shows up. */
const shows = 500 + lines.length * 70 + 500

/** What a line of the terminal is about. */
const kind = (line: string) => (line.includes('✓') || line.includes(': valid') ? 'ok' : /^(paused|wee:)/.test(line) ? 'wait' : undefined)

/** Each line of the terminal, and when it comes. A command is typed. */
const prints = issue.terminal.reduce<{ text: string; from: number; typed: boolean }[]>((all, { command, output }) => {
  const from = (all.at(-1)?.from ?? shows - 600) + 600
  const over = from + command.length * 14 + 350
  return [...all, { text: command, from, typed: true }, ...output.split('\n').map((text, i) => ({ text, from: over + i * 190, typed: false }))]
}, [])

const Written = memo(function Written({ t, on }: { t: number; on: boolean }) {
  return (
    <div className={s.written} data-on={on} aria-hidden={!on}>
      <figure className={`${s.panel} ${f.file}`}>
        <figcaption>workflow.yaml</figcaption>
        <pre>
          {lines.map((line, i) => (
            <span key={i} data-n={i + 1} data-on={t >= 500 + i * 70}>
              <Yaml>{line}</Yaml>
            </span>
          ))}
        </pre>
      </figure>
      <figure className={`night ${s.panel} ${s.terminal}`} data-on={t >= shows - 300}>
        <figcaption>Terminal</figcaption>
        <pre>
          {prints.map(({ text, from, typed }, i) =>
            typed ? (
              <b key={i} data-on={t >= from}>
                {text.slice(0, Math.max(0, (t - from) / 14))}
              </b>
            ) : (
              <span key={i} data-on={t >= from} data-kind={kind(text)}>
                {text}
              </span>
            ),
          )}
        </pre>
      </figure>
    </div>
  )
})

// ---- The stage ----

export function Ways({ draft }: { draft: Draft }) {
  const stage = useRef<HTMLDivElement>(null)
  const still = useStill()
  const [{ way, at }, setNow] = useState({ way: 0, at: 0 })
  const { made } = talk(draft)
  // The last of each scene stays long enough to read it.
  const ends = [made + 4500, closes + 4000, prints.at(-1)!.from + 4500]

  const again = useTurns(stage, (busy) => {
    if (at < ends[way]) setNow({ way, at: at + TICK })
    else if (busy) return 1000
    else setNow({ way: (way + 1) % ways.length, at: 0 })
    return TICK
  })

  // Where nothing moves, a scene is at its end.
  const time = (of: number) => (still || way !== of ? Infinity : at)
  const say = time(0)
  const draw = time(1)
  const command = COMMAND.slice(0, Math.max(0, (draw - types) / LETTER / 1.5))

  return (
    <>
      <div className={s.bar}>
        <div className="choice" role="group" aria-label="Three ways to make a workflow" style={passed(still ? 0 : at / ends[way])}>
          {ways.map(({ name }, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={way === i}
              onClick={() => {
                setNow({ way: i, at: 0 })
                again(TICK)
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="room">
          {ways.map(({ name, says }, i) => (
            <span key={name} aria-hidden={way !== i}>
              {says}
            </span>
          ))}
        </p>
      </div>
      <div className={`out ${s.stage}`} data-way={way} ref={stage}>
        <Flow
          steps={way === 0 ? (say >= made ? 3 : 0) : way === 1 ? (draw >= adds ? 4 : 3) : 0}
          shift={way !== 1 || draw < opens ? 'beside' : draw < adds ? 'list' : draw < closes ? 'after' : 'whole'}
          pressed={way === 1 && draw >= opens && draw < chooses}
          command={command}
        />
        <Chat draft={draft} t={say} on={way === 0} />
        <Picker on={way === 1 && draw >= opens && draw < adds} at={draw >= chooses - 900 ? 'Run a command' : undefined} />
        <Settings on={way === 1 && draw >= adds && draw < closes} command={command} />
        <Written t={time(2)} on={way === 2} />
      </div>
    </>
  )
}
