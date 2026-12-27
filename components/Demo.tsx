'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { jobs } from '@/content/jobs'
import { worked } from '@/lib/run'
import { useTurns } from '@/lib/turns'
import { Icon } from './Icon'
import s from './Demo.module.css'
import w from './Window.module.css'

type Stage = 'loading' | 'ready' | 'running' | 'command' | 'review' | 'again' | 'saved' | 'stopped'

/** A button of the guide presses one of the app's, or opens another job. */
interface Button {
  label: string
  press?: 'run' | 'approve' | 'change' | 'read'
  open?: number
  /** The app has the same one in sight. On a phone nothing in the app can be pressed, so there the guide has it. */
  phone?: boolean
}

/** Which of the guide's three words each moment belongs to. */
const at: { [stage in Stage]: number } = { loading: 0, ready: 0, running: 1, command: 1, review: 2, again: 2, saved: 3, stopped: 3 }

/** Every example has a tab in the app, and the first one is on top. */
const app = `/app/index.html?open=${jobs.map(({ id }) => id)}`

/** The app itself in a window, and a guide on top of it that follows what the
 *  visitor does. The app answers from recorded runs, so it needs no server, key
 *  or model (public/app). */
export function Demo() {
  // The workflow on top in the app, and how far each one is.
  const [job, setJob] = useState(0)
  const [stages, setStages] = useState<{ [id: string]: Stage }>({})
  const [dialog, setDialog] = useState(false)
  // The first run starts by itself, for who only looks. Whoever does something in the app or its guide has it to themselves.
  const [taken, setTaken] = useState(false)
  const alone = useRef(false)
  const part = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)

  const tell = (message: object) => frame.current?.contentWindow?.postMessage(message, location.origin)
  const set = (id: string, stage: Stage) => setStages((all) => ({ ...all, [id]: stage }))

  useEffect(() => {
    const hear = ({ origin, source, data }: MessageEvent) => {
      if (origin !== location.origin || source !== frame.current?.contentWindow) return
      if (data?.wee === 'taken') setTaken(true)
      if (data?.wee === 'dialog') setDialog(data.open)
      if (alone.current) {
        // Nobody asked for this run, so it leaves the page and the keyboard where they were.
        frame.current!.blur()
        if (data?.what === 'run') alone.current = false
      } else if ((data?.open || data?.what === 'run') && part.current!.getBoundingClientRect().bottom > innerHeight)
        // A run and a dialog take the whole window. Nothing else moves the page.
        part.current!.scrollIntoView({ block: 'start' })
      if (data?.wee === 'ready') setStages(Object.fromEntries(jobs.map(({ id }) => [id, 'ready'])))
      if (data?.wee !== 'event') return
      const index = jobs.findIndex(({ id }) => id === data.workflow)
      if (index < 0) return
      if (data.what === 'open') setJob(index)
      else if (data.what === 'waiting') set(data.workflow, data.tool === 'terminal' ? 'command' : data.round ? 'again' : 'review')
      else if (data.what === 'finished') set(data.workflow, data.state === 'succeeded' ? 'saved' : 'stopped')
      else set(data.workflow, 'running')
    }
    addEventListener('message', hear)
    tell({ wee: 'hello' }) // the app may have been ready before this page was
    return () => removeEventListener('message', hear)
  }, [])

  const { id, name, run, starts, command, waiting } = jobs[job]
  const stage = stages[id] ?? 'loading'
  const next = (job + 1) % jobs.length

  const open = (index: number) => {
    setTaken(true)
    setJob(index)
    set(jobs[index].id, 'ready')
    tell({ wee: 'open', id: jobs[index].id })
  }

  const press = (what: Button['press']) => {
    setTaken(true)
    if (what !== 'read') set(id, 'running') // at once, so that a second click does not press again
    tell({ wee: 'press', what })
  }

  // It stops where a person decides.
  useTurns(
    part,
    (busy) => {
      const elsewhere = document.activeElement === frame.current || document.querySelector(':focus-visible')
      if (busy || elsewhere || part.current!.getBoundingClientRect().bottom > innerHeight + 240) return 500
      alone.current = true
      press('run')
      return 1000
    },
    stage === 'ready' && !taken,
    2000,
  )

  const { feedback } = run.revisions[0]
  const guide: { [stage in Stage]: { says: ReactNode; can?: Button[] } } = {
    loading: { says: starts },
    ready: { says: starts, can: [{ label: 'Run it', press: 'run', phone: true }, { label: 'Another one', open: next, phone: true }] },
    running: { says: 'The steps light up as they work. This is a recorded run, played faster. The times it shows are the real ones.' },
    command: { says: command, can: [{ label: 'Approve', press: 'approve', phone: true }] },
    review: {
      says: `${waiting} Read it, then approve it or ask for a change. The file is not saved before that.`,
      can: [
        { label: 'Approve', press: 'approve', phone: true },
        { label: `Ask: “${feedback}”`, press: 'change', phone: true },
      ],
    },
    again: { says: 'The step answered your note with a new version. Approve it, and it is saved.', can: [{ label: 'Approve', press: 'approve', phone: true }] },
    saved: {
      says: `Saved as ${run.approval.what}. The recorded run worked for ${worked(run)} on a laptop, and its model cost $0.`,
      can: [
        { label: 'Open the file', press: 'read' },
        { label: `Next: ${jobs[next].short.toLowerCase()}`, open: next },
      ],
    },
    stopped: { says: 'The run stopped there. Nothing was saved.', can: [{ label: 'Start again', open: job }] },
  }
  const { says, can } = guide[stage]

  return (
    <section id="demo" className={s.demo} aria-labelledby="demo-title">
      <div className="head">
        <h2 id="demo-title">This is wee at work.</h2>
        <p className="lede">
          A sandbox with the app itself and recorded runs of four workflows. Each one stops where a person decides.
          Nothing leaves this page.
        </p>
      </div>

      <div
        className={`out flip ${w.window}`}
        ref={part}
        data-stage={stage}
        data-reading={dialog || stage === 'command' || stage === 'review' || stage === 'again'}
        // On a phone a tap goes through the app and lands here. Its Run button is in sight, so the tap presses it.
        onClick={({ target, currentTarget }) => {
          if (target === currentTarget && stage === 'ready' && getComputedStyle(frame.current!).pointerEvents === 'none') press('run')
        }}
      >
        <div className={`${w.bar} ${s.guide}`}>
          <ol>
            {['Run', 'Watch', 'Decide'].map((word, i) => (
              <li key={word} data-done={i < at[stage]} aria-current={i === at[stage] ? 'step' : undefined}>
                <i>{i < at[stage] && <Icon name="check" />}</i>
                {word}
              </li>
            ))}
          </ol>
          <p role="status">{says}</p>
          <div className={s.can}>
            {can?.map((button, i) => (
              <button
                key={button.label}
                type="button"
                className="button"
                data-kind={button.phone && !i ? 'run' : undefined}
                data-phone={button.phone}
                onClick={() => (button.press ? press(button.press) : open(button.open!))}
              >
                {button.label}
              </button>
            ))}
          </div>
          <a className={w.icon} href={app} target="_blank" title="Open it full screen" aria-label="Open the app full screen">
            <Icon name="expand" />
          </a>
        </div>
        <a className="skip" href="#examples">
          Skip the app
        </a>
        <iframe ref={frame} src={`${app}&guide=1`} title={`wee, with the workflow “${name}”`} />
        <noscript>
          <p className={s.none}>The app runs in this page with JavaScript, which is off in your browser.</p>
        </noscript>
      </div>
    </section>
  )
}
