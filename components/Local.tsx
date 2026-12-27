'use client'

import { useRef, useState } from 'react'
import { jobs } from '@/content/jobs'
import { seconds } from '@/lib/run'
import { passed, useTurns } from '@/lib/turns'
import { Scrub } from './Scrub'
import s from './Local.module.css'

/** The times of the recorded runs, laid out as the app's own Metrics tab. */
export function Local() {
  const part = useRef<HTMLDivElement>(null)
  const [job, setJob] = useState(0)
  /** The moment the chart is read at, in tenths of a second. */
  const [at, setAt] = useState<number>()
  const { run } = jobs[job]
  const total = run.steps.at(-1)!.startMs
  // The last step is the one that waits to save.
  const steps = run.steps.slice(0, -1).map(({ id, title, kind, startMs, endMs }) => ({ id, title, ai: kind === 'ai', from: startMs, to: endMs! }))
  const place = (ms: number) => `${(ms / total) * 100}%`

  const every = total > 10_000 ? 5000 : 1000
  const marks = Array.from({ length: Math.ceil(total / every) }, (_, i) => i * every)
  const now = at === undefined ? -1 : at * 100
  const works = ({ from, to }: { from: number; to: number }) => from <= now && now < to
  const then = `${(now / 1000).toFixed(1)} s`

  const open = (one: number) => {
    setJob(one)
    setAt(undefined)
    return 900
  }

  // It goes through a run in five seconds, and then through the next one. Whoever reads the chart, or picks another
  // run, moves the same counter, and it goes on from there.
  const max = Math.floor(total / 100)
  const again = useTurns(part, (busy) => {
    if (busy) return 1000
    if (at === undefined || at < max) {
      setAt(at === undefined ? 0 : Math.min(max, at + max / 150))
      return 33
    }
    return open((job + 1) % jobs.length)
  })

  return (
    <section className="section" id="local" aria-labelledby="local-title">
      <div className="head">
        <h2 id="local-title">A laptop is enough to start (at $0).</h2>
        <p className="lede">
          With a model on your own computer, through Ollama, LM Studio, MLX or llama.cpp, the AI
          steps cost nothing and your files stay there. Each step can have its own model, so a
          harder one can use OpenAI, Anthropic or a compatible provider with your key.
        </p>
      </div>
      <div className={`card out ${s.metrics}`}>
        <div className={s.top}>
          <div className="choice" role="group" aria-label="Recorded run" style={passed((at ?? 0) / max)}>
            {jobs.map(({ id, short }, i) => (
              <button key={id} type="button" aria-pressed={i === job} onClick={() => again(open(i))}>
                {short}
              </button>
            ))}
          </div>
          <p>Qwen3 4B, 4-bit, on an Apple M5 laptop with 16 GB</p>
        </div>
        <dl>
          <div>
            <dt>Time</dt>
            <dd className="figure">{seconds(total)}</dd>
            <dd>from Run to your decision</dd>
          </div>
          <div>
            <dt>Model cost</dt>
            <dd className="figure">$0.00</dd>
            <dd>{steps.filter(({ ai }) => ai).length} AI steps, no provider</dd>
          </div>
        </dl>
        <div className={s.chart} data-read={at !== undefined} ref={part}>
          <ol aria-label="How long each step worked">
            {steps.map((step) => (
              <li key={step.id} data-works={works(step)}>
                <span>{step.title}</span>
                <div>
                  <i data-mark={step.ai ? 'ai' : 'tool'} style={{ left: place(step.from), width: place(step.to - step.from) }} />
                </div>
                <b>{seconds(step.to - step.from)}</b>
              </li>
            ))}
          </ol>
          <div className={s.time}>
            {marks.map((ms) => (
              <span key={ms} style={{ left: place(ms) }}>
                {ms / 1000} s
              </span>
            ))}
            {at !== undefined && <b style={{ left: place(now) }}>{then}</b>}
            <Scrub
              label="Moment of the run"
              max={max}
              value={at ?? 0}
              text={`${then}: ${steps.filter(works).map(({ title }) => title).join(' and ')}`}
              onRead={setAt}
            />
          </div>
        </div>
        <p className="key">
          <span>
            <i data-mark="ai" />
            AI step
          </span>
          <span>
            <i data-mark="tool" />
            Tool, no model
          </span>
        </p>
      </div>
    </section>
  )
}
