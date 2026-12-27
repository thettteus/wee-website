'use client'

import { useRef } from 'react'
import { attempts, files } from '@/content/attempts'
import { useTour } from '@/lib/turns'
import { Yaml } from './Code'
import { Icon, type IconName } from './Icon'
import f from './File.module.css'
import s from './Control.module.css'

/** As the app marks a run: what failed, what a limit stopped and what waits for a person. */
const icons: { [end: string]: IconName } = { Refused: 'close', Stopped: 'limit', 'Waits for you': 'person' }

/** What you decide, and for the one that is on: the lines that say it, and what wee said to a step that went past them. */
export function Control() {
  const part = useRef<HTMLDivElement>(null)
  const [at, setAt] = useTour(part, attempts.length, 7000, 7000)

  return (
    <section className="section" id="control" aria-labelledby="control-title">
      <div className="head">
        <h2 id="control-title">You decide how far it goes.</h2>
        <p className="lede">
          Say it once, in two files. What is not on your lists is refused, even if you approve it by
          mistake. These are wee’s own answers, from real runs.
        </p>
      </div>

      <div className={`card out ${s.control}`} ref={part}>
        <ul className={`choice ${s.decide}`}>
          {attempts.map(({ decide }, i) => (
            <li key={decide}>
              <button type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
                {decide}
              </button>
            </li>
          ))}
        </ul>
        <div className="room">
          {attempts.map(({ decide, file, from, lines, tool, tries, target, end, says }, i) => (
            <figure key={decide} className={`${f.file} ${s.proof}`} aria-hidden={i !== at}>
              <figcaption>
                {file} <span>{files[file]}</span>
              </figcaption>
              <pre>
                {lines.split('\n').map((line, i) => (
                  <span key={i} data-n={from + i}>
                    <Yaml>{line}</Yaml>
                  </span>
                ))}
              </pre>
              <div>
                <span className="step-icon" data-icon={tool}>
                  <Icon name={tool} />
                </span>
                <p>
                  {tries}
                  <code>{target}</code>
                </p>
                <p>
                  <b className={f.mark} data-kind={end === 'Waits for you' ? 'wait' : 'fail'}>
                    <Icon name={icons[end]} />
                    {end}
                  </b>
                  <code>{says}</code>
                </p>
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
