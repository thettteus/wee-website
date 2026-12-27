import type { Draft } from '@/content/draft'
import { REPOSITORY } from '@/lib/repository'
import { Code } from './Code'
import { Ways } from './Ways'
import s from './Developers.module.css'

export function Developers({ draft }: { draft: Draft }) {
  return (
    <section className="section" id="developers" aria-labelledby="developers-title">
      <div className="head">
        <h2 id="developers-title">
          Say it, draw it or write it. <br />
          It is the same workflow.
        </h2>
        <p className="lede">
          Start from a sentence, on the canvas or in your editor. What wee saves is a YAML file, and the app opens it again.
        </p>
      </div>

      <Ways draft={draft} />

      <ul className={`out ${s.uses}`}>
        <li>
          <h3>Run it from a script</h3>
          <pre role="group" tabIndex={0} aria-label="What wee run answers">
            <b>$ wee run workflow.yaml; echo $?</b>
            {`
0 it worked       2 a limit was reached
1 a step failed   3 not a valid workflow`}
          </pre>
        </li>
        <li>
          <h3>Put it in your program</h3>
          <a href={`${REPOSITORY}/blob/main/docs/sdk-reference.md`}>Go library, before 1.0</a>
          <pre role="group" tabIndex={0} aria-label="Go">
            <Code>{`exec, err := wf.Run(ctx, options)
pending, err := exec.PendingApprovals()
exec.Approve(ctx, pending[0].CheckpointID)`}</Code>
          </pre>
        </li>
        <li>
          <h3>Review it like code</h3>
          <pre role="group" tabIndex={0} aria-label="A change to the file">
            {'  budget:\n'}
            <del>-     maxTokens: 8000</del>
            <ins>+     maxTokens: 12000</ins>
          </pre>
        </li>
      </ul>
    </section>
  )
}
