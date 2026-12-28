'use client'

import { useState } from 'react'
import { REPOSITORY, TRY } from '@/lib/repository'
import { Icon } from './Icon'
import s from './Get.module.css'

const ways = [
  {
    name: 'Docker',
    lines: [`git clone ${REPOSITORY}.git wee`, 'cd wee', 'docker compose up --build'],
    needs: 'Docker with Compose, and Git. The first start takes a few minutes.',
  },
  {
    name: 'From source',
    lines: [
      `git clone ${REPOSITORY}.git wee`,
      'cd wee',
      'go build -o wee ./cli',
      'pnpm --dir ui install && pnpm --dir ui build',
      './wee serve --templates examples/templates --ui-dir ui/dist',
    ],
    needs: 'Go 1.23, Node 22.12 and pnpm 10, or newer, and Git.',
  },
]

/** Two ways to install, drawn as the two kinds of step: yours is a tool step, and your
 *  agent's an AI step, which gets a page of instructions (public/install.md). */
export function Get({ instructions }: { instructions: string }) {
  const [way, setWay] = useState(ways[0])
  const [copied, setCopied] = useState('')

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      return // The browser refused. The text can still be selected and copied by hand.
    }
    setCopied(text)
  }

  const commands = way.lines.join('\n')
  return (
    <section className={`section ${s.get}`} id="get" aria-labelledby="get-title">
      <div className="head">
        <h2 id="get-title">Get wee</h2>
        <p className="lede">
          Free and open source under Apache 2.0, with no account. A hosted model is billed by its
          provider. To look first, <a href={TRY}>try it in the browser</a>: it opens in your own GitHub
          account, which has free hours every month.
        </p>
      </div>

      <div className={`out ${s.ways}`}>
        <article className={`card ${s.way}`}>
          <header>
            <span className="step-icon" data-icon="terminal">
              <Icon name="terminal" />
            </span>
            <h3>Do it yourself</h3>
            <div className="choice" role="group" aria-label="Ways to install">
              {ways.map((option) => (
                <button key={option.name} type="button" aria-pressed={option === way} onClick={() => setWay(option)}>
                  {option.name}
                </button>
              ))}
            </div>
          </header>
          <pre className={s.lines} role="group" tabIndex={0} aria-label={`Commands for ${way.name}`}>
            {way.lines.map((line) => (
              <code key={line}>{line}</code>
            ))}
          </pre>
          <p>
            You need {way.needs} Then open <a href="http://localhost:7676">localhost:7676</a> and
            connect a model. The{' '}
            <a href={`${REPOSITORY}/blob/main/README.md`}>installation guide</a> has the details.
          </p>
          <button type="button" className="button" data-kind="main" onClick={() => copy(commands)}>
            <Icon name={copied === commands ? 'check' : 'copy'} />
            {copied === commands ? 'Copied' : 'Copy the commands'}
          </button>
        </article>

        <article className={`card flip ${s.way}`} data-kind="ai">
          <header>
            <span className="step-icon" data-icon="ai">
              <Icon name="ai" />
            </span>
            <h3>Ask your agent</h3>
          </header>
          <pre className={s.page} role="group" tabIndex={0} aria-label="Instructions for your agent">
            {instructions}
          </pre>
          <p>
            Paste this into Claude Code, Codex, Cursor or another agent. It installs wee, checks
            that it runs and connects a model. It asks you before it adds anything to your system.
          </p>
          <button type="button" className="button" data-kind="run" onClick={() => copy(instructions)}>
            <Icon name={copied === instructions ? 'check' : 'copy'} />
            {copied === instructions ? 'Copied. Paste it to your agent' : 'Copy the instructions'}
          </button>
        </article>
        <span className="sr-only" role="status">
          {copied && 'Copied'}
        </span>
      </div>

      <div className={`out ${s.sure}`}>
        <p>
          <b>Check it first.</b> Read the <a href={`${REPOSITORY}/blob/main/LICENSE`}>license</a>,{' '}
          <a href={`${REPOSITORY}/commits/main`}>what changed last</a>, the{' '}
          <a href={`${REPOSITORY}/actions`}>tests of every commit</a> and the{' '}
          <a href={`${REPOSITORY}/blob/main/SECURITY.md#known-limits--please-dont-report-these-as-vulnerabilities`}>
            limits of its security
          </a>
          .
        </p>
        <p>
          <b>Remove it any time.</b> Delete its folder, and all that wee kept goes with it. With Docker, run this
          there first: <code>docker compose down -v --rmi all</code>
        </p>
      </div>
    </section>
  )
}
