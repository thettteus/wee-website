import { readFileSync } from 'node:fs'

interface Progress {
  kind: string
  text?: string
  messages?: { content: string }[]
}
interface Recording {
  ask: { description: string; model: string }
  lines: [ms: number, line: { progress?: Progress; result?: { reply: string; provenance: { inputTokens: number; outputTokens: number; costUsd: number } } }][]
}

// The recording of the assistant that the demo plays too (embed/draft.mjs). Read once: after a new one, restart `npm run dev`.
const { ask, lines }: Recording = JSON.parse(readFileSync('public/app/fixtures.json', 'utf8')).get['POST /api/author']
const pieces = lines.filter(([, { progress }]) => progress?.kind === 'text')
const text = pieces.map(([, { progress }]) => progress!.text).join('')
const [took, { result }] = lines.at(-1)!
const { reply, provenance } = result!

/** What the app says while each part of the answer is written (ui/src/components/AssistantTrace.tsx). */
const parts: { [key: string]: string } = {
  reply: 'its reply',
  workers: 'the AI steps',
  nodes: 'the steps',
  edges: 'the order of the steps',
  inputs: 'the inputs',
  budget: 'the limits',
}
const fields: { [key: string]: string } = {
  objective: 'instructions',
  contextPolicy: 'what it reads',
  contract: 'answer and criteria',
  model: 'model',
  tool: 'tool',
}
const title = (id: string) => id.replace(/(^|-)\w/g, (first) => first.replace('-', ' ').toUpperCase())

/** Where in the text each of these begins. */
// shortcut: the depth of a key is its indent, which this answer has; use the app's readPartial if a new recording has none
function writing() {
  const says: [from: number, what: string][] = []
  let at = 0
  let part = ''
  let step = ''
  for (const line of text.split('\n')) {
    const [, indent, key, value] = line.match(/^( *)"(\w+)": ?"?([\w-]*)/) ?? []
    const deep = indent?.length
    const from = at + deep + key?.length + 2 // after the key
    if (deep === 2 || (deep === 4 && part !== 'workers')) {
      part = key
      says.push([from, parts[key] ?? 'the answer'])
    } else if (deep === (part === 'workers' ? 6 : 8) && (key === 'id' || step)) {
      if (key === 'id') step = title(value)
      says.push([key === 'id' ? at + line.lastIndexOf('"') + 1 : from, step + (fields[key] ? `: ${fields[key]}` : '')])
    } else if (line.search(/[}\]]/) === (part === 'workers' ? 4 : 6)) {
      step = ''
      says.push([at + line.search(/\S/) + 1, parts[part]])
    }
    at += line.length + 1
  }
  return says.filter(([, what], i) => what !== says[i - 1]?.[1])
}

export const draft = {
  ask: ask.description,
  model: ask.model,
  /** Characters sent, when the first word came and when the draft was there, in ms. */
  sent: lines[0][1].progress!.messages!.reduce((sum, { content }) => sum + content.length, 0),
  first: pieces[0][0],
  took,
  text,
  says: writing(),
  reply,
  tokens: provenance.inputTokens + provenance.outputTokens,
  cost: provenance.costUsd,
}
export type Draft = typeof draft
