import { REPOSITORY } from '@/lib/repository'
import { Icon } from './Icon'
import s from './Questions.module.css'

const questions: [question: string, answer: string][] = [
  [
    'Why not a script that calls a model?',
    'A script is fine for one call. Then you want it to stop at a limit, ask before it changes something, try again when the format is wrong, and tell you later what it did. wee is that part.',
  ],
  [
    'Why not n8n?',
    'n8n connects apps, and there it is ahead: over a thousand integrations, schedules, teams and a hosted version. wee is for work on your code. The workflow is a file in your repository, no step starts after the limit you set, and a change waits for your yes until you say otherwise. To link a form to Slack, use n8n.',
  ],
  [
    'Is it an agent?',
    'No. An agent picks its own next move. In wee you draw the steps, they decide what happens and when, and a model only does the one it was given.',
  ],
  [
    'Which models can I use?',
    'Local, hosted, or both: each step has its own. wee finds the ones that run on your computer in Ollama, LM Studio, MLX or llama.cpp. For OpenAI, Anthropic or Kimi you add your key, and any server that speaks the OpenAI API works too.',
  ],
  [
    'Does my code leave my computer?',
    'Not with a local model, unless a step of yours goes to the web. A hosted model receives what its step reads, and nothing else. wee has no account and no usage tracking.',
  ],
  [
    'What does it cost?',
    'wee is free, and so is a local model. A hosted model is billed by its provider. wee shows what each step cost, and starts no other one after the limit you set.',
  ],
  [
    'What can it read and reach?',
    'Text files in one folder that you choose, such as code, logs, Markdown and CSV. GitHub, and the commands and sites on your list. It does not open PDF or Office files, and has no connectors for Slack, email or Drive.',
  ],
  [
    'What does it not protect me from?',
    'Once you approve a command, it runs with your own access, and nothing isolates it. A folder from someone else can bring its own permissions, in wee.yaml: read it before you run it, as you would a script. And wee has no login, so keep it off your network.',
  ],
  [
    'Can I trust the answers?',
    'Check them, as you would a colleague’s. wee makes sure that an answer has the fields and the format you asked for. It cannot know that the answer is right, so a step that changes something asks you first, until you tell it not to.',
  ],
  [
    'Can it start by itself?',
    'Yes, from GitHub or a script. While wee is open, it can watch a repository and start on a new pull request, issue or commit, or a failed check. In a pipeline, wee run does it. It has no calendar.',
  ],
  [
    'Can my team use it together?',
    'Share the workflow, not the app. wee is for one person on one computer, with no login. A workflow is a file, so your team shares it through Git, and each person runs it on their own.',
  ],
  [
    'How finished is it?',
    'It works, and it is young. You can do today what this page shows. The Go library is at 0.1.0, so its API can change. There is no installer yet: you start wee with Docker, or build it.',
  ],
]

export const Questions = () => (
  <section className={`section ${s.questions}`} id="questions" aria-labelledby="questions-title">
    <div>
      <h2 id="questions-title">Questions before you install.</h2>
      <p className="lede">
        Is yours not here? <a href={`${REPOSITORY}/issues`}>Ask it on GitHub</a>.
      </p>
      <article className={`card ${s.maker}`}>
        <header>
          {/* eslint-disable-next-line @next/next/no-img-element -- a static site has no server to resize it */}
          <img src="/matt.webp" alt="" width={96} height={96} loading="lazy" />
          <div>
            <h3>Matt</h3>
            <p>
              Product engineer <br />
              Software, AI and data
            </p>
            <p>Vancouver, CA</p>
          </div>
        </header>
        <p>
          Matt started wee in July 2026, and maintains it alone. He works directly with tech CEOs on product
          development.
        </p>
        <p>
          <a href="https://github.com/thettteus">
            <Icon name="github" />
            GitHub
          </a>
          <a href="https://mattbuilds.io/">
            <Icon name="http" />
            mattbuilds.io
          </a>
        </p>
      </article>
    </div>
    <div>
      {questions.map(([question, answer], i) => (
        <details key={question} name="question" open={i === 0}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  </section>
)
