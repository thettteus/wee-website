'use client'

import { Fragment, useRef, useState } from 'react'
import { checks, commits, errors, file, issue, jobs, log, missing, notes, repeat, rules, told } from '@/content/jobs'
import { changed } from '@/lib/changed'
import { useTour, useTurns } from '@/lib/turns'
import { REPOSITORY } from '@/lib/repository'
import { Code } from './Code'
import { Scrub } from './Scrub'
import f from './File.module.css'
import s from './Examples.module.css'

const findings = [
  ...checks.map(({ aRule, problem, line, newLine }) => ({ rule: aRule, text: problem, line, newLine })),
  ...missing.map(({ aRule, toAdd }) => ({ rule: aRule, text: toAdd, line: '', newLine: '' })),
].map((finding) => ({ ...finding, n: finding.line && file.findIndex((text) => text.includes(finding.line)) + 1 }))

const longest = (texts: string[]) => texts.reduce((a, b) => (b.length > a.length ? b : a))

/** The file of the pull request, with what the recorded review found in it. */
function Review() {
  const part = useRef<HTMLElement>(null)
  const [at, setAt] = useTour(part, findings.length, 3600)
  const { line, newLine } = findings[at]
  return (
    <article className={`card ${s.review}`} ref={part}>
      <div>
        <h3>Review a pull request against your own rules</h3>
        <p className={s.what}>It checks a diff line by line and writes the change to ask for.</p>
        <p className="figure">
          {findings.length} <small>things to fix before the merge</small>
        </p>
        <ul>
          {findings.map(({ rule, text, n }, i) => (
            <li key={rule}>
              <button
                type="button"
                aria-pressed={i === at}
                onClick={() => setAt(i)}
              >
                <small className={f.mark} data-kind={n ? '' : 'wait'}>
                  {n ? `Line ${n}` : 'Missing'}
                </small>
                <b>{rule}</b>
                <span>{text}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <figure className={f.file}>
        <figcaption>
          src/refund.ts
          <span className="room">
            {findings.map(({ rule }, i) => (
              <span key={rule} aria-hidden={i !== at}>
                <b>Your rule</b> {rules[rule]}
              </span>
            ))}
          </span>
        </figcaption>
        <div className="room">
          <pre role="group" tabIndex={0} aria-label="The file, with the line to change">
            {file.map((text, i) => {
              const found = findings.findIndex(({ line }) => line && text.includes(line))
              const here = found === at
              if (!here)
                return (
                  <span key={i} data-n={i + 1} data-found={found >= 0} onClick={() => found >= 0 && setAt(found)}>
                    <Code>{text}</Code>
                  </span>
                )
              const [before, gone, added, after] = changed(line, newLine)
              const indent = text.slice(0, text.indexOf(line))
              return (
                <Fragment key={i}>
                  <del data-n={i + 1} data-found data-here>
                    {indent + before}
                    <b>{gone}</b>
                    {after}
                  </del>
                  <ins data-n="+">
                    {indent + before}
                    <b>{added}</b>
                    {after}
                  </ins>
                </Fragment>
              )
            })}
          </pre>
          <pre aria-hidden="true">
            {[...file, longest(findings.map(({ newLine }) => `  ${newLine}`))].map((text, i) => (
              <span key={i}>{text}</span>
            ))}
          </pre>
        </div>
      </figure>
    </article>
  )
}

/** The errors of the log, and the first one about this order. */
const places = log.flatMap(({ error }, i) => (error ? [i] : []))
const start = places.find((i) => i >= log.findIndex(({ mine }) => mine))!

/** The log of the recorded run, read at the pointer, and from there on from error to error. */
function Log() {
  const part = useRef<HTMLElement>(null)
  const [at, setAt] = useState(start)
  useTurns(part, (busy) => {
    if (!busy) setAt(places.find((i) => i > at) ?? places[0])
    return 3200
  })
  const { time, text } = log[at]
  return (
    <article className="card" ref={part}>
      <h3>Turn a complaint into an issue</h3>
      <p>It finds the customer’s error in the log and writes the steps to repeat it.</p>
      <p className="figure">
        {log.length} <small>lines in the log, {log.filter((line) => line.mine).length} about this order</small>
      </p>
      <div className={s.log}>
        {log.map(({ error, mine }, i) => (
          <i key={i} data-mark={mine ? 'fail' : ''} data-error={error} data-here={i === at} />
        ))}
        <Scrub label="Line of the log" max={log.length - 1} value={at} text={`${time} ${text}`} onRead={setAt} />
      </div>
      <p className={`room ${s.line}`} aria-hidden="true">
        <span>
          <b>{time}</b> {text}
        </span>
        <span aria-hidden="true">{longest(log.map(({ time, text }) => `${time} ${text}`))}</span>
      </p>
      <figure className={f.file}>
        <figcaption>
          issue.md <span>Waits for you</span>
        </figcaption>
        <p>{issue}</p>
        <ul>
          {repeat.map((step, i) => (
            <li key={step}>
              <b>{i === 0 && 'Steps'}</b>
              {step}
            </li>
          ))}
          <li>
            <b>Log</b>
            {errors.times} times, from src/coupon.ts:31
          </li>
        </ul>
      </figure>
    </article>
  )
}

/** The commits of a release, and the sentence that each one became. */
function Notes() {
  const part = useRef<HTMLElement>(null)
  const [at, setAt] = useTour(part, told.length, 2800)
  const pair = (i: number) => ({ 'data-here': i === at, onPointerEnter: () => setAt(i) })
  return (
    <article className="card" ref={part}>
      <h3>Write the release notes</h3>
      <p>A command drops the chores. A model says the rest in words your users know.</p>
      <p className={s.prompt}>$ git log --oneline</p>
      <ol className={s.commits}>
        {commits.map(({ hash, kind, about }) => {
          const place = told.findIndex((commit) => commit.hash === hash)
          const kept = place >= 0
          const Text = kept ? 'span' : 'del'
          return (
            <li key={hash} data-kind={kept ? kind : ''} {...(kept && pair(place))}>
              <i>{hash}</i>{' '}
              <Text>
                <b>{kind}</b>
                {about}
              </Text>
            </li>
          )
        })}
      </ol>
      <figure className={f.file}>
        <figcaption>
          notes-2.4.md <span>Waits for you</span>
        </figcaption>
        <ul>
          {notes.map((line, i) => {
            const { hash, kind } = told[i]
            return (
              <li key={hash} data-kind={kind} {...pair(i)}>
                <b>{kind === 'feat' ? 'New' : 'Fixed'}</b>
                {line}
              </li>
            )
          })}
        </ul>
      </figure>
    </article>
  )
}

/** What came out of three recorded runs, drawn from the runs themselves. */
export function Examples() {
  return (
    <section className="section" id="examples" aria-labelledby="examples-title">
      <div className="head">
        <h2 id="examples-title">Hand over the work around the code.</h2>
        <p className="lede">
          Each step reads only what it needs and does one thing. These results came out of real
          runs on sample files, with a small model on a laptop.
        </p>
      </div>

      <div className={`out ${s.cards}`}>
        <Review />
        <Log />
        <Notes />
      </div>

      <p className={s.more}>
        These workflows were made for this page. Download them with their sample files:{' '}
        {jobs.map(({ id, short }, i) => (
          <Fragment key={id}>
            {i > 0 && ', '}
            <a href={`/workflows/${id}.zip`}>{short.toLowerCase()}</a>
          </Fragment>
        ))}
        . wee comes with <a href={`${REPOSITORY}/tree/main/examples`}>templates that read GitHub</a>: review a
        public pull request from its link, sort an issue, rate the risk of a change, or fix what a review found and
        open the pull request, asking you before each write.
      </p>
    </section>
  )
}
