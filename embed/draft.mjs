#!/usr/bin/env node
// Asks a wee server for a draft as the app does, and keeps each line of the answer with the ms at which it came.
// usage: node draft.mjs <server url> <out.json> [--save]
// With --save it also saves the draft in the library, and says what to run in the app with this model and this file.
import { writeFileSync } from 'node:fs'

const [server, out, save] = process.argv.slice(2)
if (!server || !out) {
  console.error('usage: node draft.mjs <server url> <out.json> [--save]')
  process.exit(2)
}
// The first idea the assistant offers (ui/src/components/AssistantPanel.tsx), and the model of the other recorded runs.
const model = { provider: 'local-mlx', model: 'mlx-community/Qwen3-4B-4bit' }
const ask = {
  description: 'Read a GitHub issue file, classify it as bug, feature or docs, and save the label to a file.',
  ...model,
  executionModel: model, // the app asks for this when the model is on this computer (ui/src/assistantStore.ts)
  maxTokens: 30000,
  context: [],
}
const inputs = { issueFile: 'issue-1042.md' }

async function send(method, path, body, accept = 'application/json') {
  const res = await fetch(new URL(path, server), { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Accept: accept } })
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`)
  return res
}

const from = Date.now()
const lines = []
let rest = ''
for await (const part of (await send('POST', '/api/author', ask, 'application/x-ndjson')).body.pipeThrough(new TextDecoderStream())) {
  const whole = (rest + part).split('\n')
  rest = whole.pop()
  for (const line of whole) lines.push([Date.now() - from, JSON.parse(line)])
}
const { result, error } = lines.at(-1)[1]
if (!result?.draft || result.problems?.length) throw new Error(error ?? `The draft has problems: ${result?.problems}`)
writeFileSync(out, JSON.stringify({ ask, lines }))
console.log(`${lines.length} lines in ${lines.at(-1)[0]} ms: ${result.reply}`)
if (save) {
  const { id } = await (await send('POST', '/api/author/accept', { draft: result.draft, provenance: result.provenance })).json()
  await send('PUT', `/api/workflows/${id}/run-setup`, { model, inputs })
  console.log(`Saved ${id}. Run it once and approve what it writes. ${inputs.issueFile} must be in the folder of the server.`)
}
