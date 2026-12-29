#!/usr/bin/env node
// Keeps what the page needs of a recorded run, as wee wrote it.
// usage: node scripts/keep-run.mjs <workspace folder> <run id> <model, as the page names it> > content/runs/<workflow>.json
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const [workspace, run, model] = process.argv.slice(2)
if (!model) {
  console.error('usage: node scripts/keep-run.mjs <workspace folder> <run id> <model>')
  process.exit(2)
}
const events = readFileSync(join(workspace, 'executions', run, 'events.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line))
if (events.some(({ type }) => type === 'CacheHit')) throw new Error('A step came from the cache, so its time is not real.')
const { workflow, inputs } = JSON.parse(readFileSync(join(workspace, 'executions', run, 'snapshot.json'), 'utf8'))
const from = Date.parse(events[0].timestamp)
const at = (event) => (event ? Date.parse(event.timestamp) - from : null)
const of = (type, id) => events.filter((event) => event.type === type && event.nodeId === id)
const steps = workflow.nodes.map(({ id, tool }) => {
  const made = of('ArtifactCreated', id).at(-1)
  return {
    id,
    kind: tool?.toolName ?? 'ai',
    startMs: at(of('WorkerStarted', id)[0]), // a step that asked starts again after the answer
    endMs: at(of('WorkerFinished', id).at(-1)),
    output: made && JSON.parse(readFileSync(join(workspace, 'artifacts', made.payload.hash), 'utf8')),
  }
})
const asked = events.find(({ type }) => type === 'ApprovalRequested')?.payload.input
console.log(JSON.stringify({ id: workflow.id, recorded: { run, model, date: events[0].timestamp.slice(0, 10) }, inputs, steps, approval: asked && { what: asked.path, payload: asked.content } }, null, 1))
