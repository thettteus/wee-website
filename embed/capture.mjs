#!/usr/bin/env node
// Writes what the demo knows: every answer a wee server gives while a person clicks around.
// usage: [KEEP_OUT="names,that,must,not,show"] node capture.mjs <server url> <out.json> <draft.json> [ids of runs to leave out ...]
// It only sends GETs, so it never changes the server. draft.json is what draft.mjs wrote.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { gzipSync } from 'node:zlib'

const [server, out, draft, ...leaveOut] = process.argv.slice(2)
if (!draft) {
  console.error('usage: node capture.mjs <server url> <out.json> <draft.json> [ids of runs to leave out ...]')
  process.exit(2)
}

// ---- Read everything ---------------------------------------------------------------------------

let get = {}
async function read(path) {
  const res = await fetch(new URL(path, server))
  if (res.ok) return (get[path] = await res.json())
  console.log(`  not there: ${path} (${res.status} ${(await res.text()).trim().slice(0, 90)})`)
}
const flows = (await read('/api/workflows')) ?? []
const paths = new Set(flows.map((flow) => flow.path))
// A run of a workflow that is not in the library has nothing to open.
const runs = ((await read('/api/executions')) ?? []).filter((run) => paths.has(run.workflowPath) && !leaveOut.includes(run.id))
get['/api/executions'] = runs
for (const path of ['settings', 'templates', 'watches', 'models/local', 'evals', 'evals/sources', 'datasets']) await read(`/api/${path}`)
for (const { name, recorded } of get['/api/templates'] ?? []) if (recorded) await read(`/api/templates/${name}/recording`)
for (const { id } of runs) for (const part of ['', '/approvals', '/command']) await read(`/api/executions/${id}${part}`)
for (const { id, path } of flows) {
  const { entry, workflow } = await read(`/api/workflows/${id}`)
  const nodes = [...workflow.nodes]
  for (const hash of new Set(entry.versions?.map((version) => version.hash)))
    nodes.push(...((await read(`/api/workflows/${id}/versions/${hash}`))?.workflow.nodes ?? []))
  const dir = path.replace(/\/[^/]*$/, '')
  for (const worker of new Set(nodes.flatMap((node) => node.worker?.split('@')[0] ?? []))) await read(`/api/workers/${worker}?dir=${dir}`)
}
for (const { id } of get['/api/settings']?.connections ?? []) await read(`/api/connections/${id}/models`)
for (const { id } of get['/api/evals']?.jobs ?? []) await read(`/api/evals/jobs/${id}`)
for (const { id } of get['/api/evals']?.reports ?? []) for (const part of ['', '/labeled']) await read(`/api/evals/reports/${id}${part}`)
for (const { id } of get['/api/datasets'] ?? []) for (const part of ['examples', 'versions']) await read(`/api/datasets/${id}/${part}`)
get['POST /api/author'] = JSON.parse(readFileSync(draft, 'utf8'))

// ---- Drop what the app does not show -------------------------------------------------------------

// Names that must not be on the site, given with KEEP_OUT="one,another".
const banned = (process.env.KEEP_OUT ?? '').split(',').filter(Boolean).map((word) => new RegExp(word.replace(/[^\w ]/g, '.'), 'i'))
const names = (value) => banned.some((word) => word.test(typeof value === 'string' ? value : JSON.stringify(value)))
get['/api/templates'] = get['/api/templates']?.filter((template) => !names(template))
// A model server lists whatever is on the machine. Keep the models this data uses.
const used = JSON.stringify([runs.map(({ id }) => get[`/api/executions/${id}`]), get['/api/evals']])
for (const place of [...(get['/api/models/local'] ?? []), ...Object.keys(get).flatMap((path) => (path.startsWith('/api/connections/') ? get[path] : []))])
  place.models = place.models?.filter((model) => used.includes(model))

const base64 = new Set(['content', 'inputContent', 'outputContent', 'correctedContent'])
let last = 0
function keep(value, key) {
  if (Array.isArray(value)) return value.map((item) => keep(item, key))
  if (typeof value === 'string') {
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/.test(value)) {
      last = Math.max(last, Date.parse(value))
      return new Date(value).toISOString() // its offset would tell where this was recorded
    }
    // Outputs come as base64. As text they are smaller, and the cleaning below can read them.
    if (!base64.has(key)) return value
    const text = Buffer.from(value, 'base64').toString()
    return Buffer.from(text).toString('base64') === value && value ? { b64: text } : value
  }
  if (!value || typeof value !== 'object') return value
  const { prevHash, executionId, ...event } = value // the shim writes the id again; the app does not check the chain
  return Object.fromEntries(Object.entries(value.type && value.timestamp ? event : value).map(([name, item]) => [name, keep(item, name)]))
}
get = keep(get)

// ---- Remove machine paths, names and tokens --------------------------------------------------------

let text = JSON.stringify({ last, get })
const removed = new Map()
const note = (from, to, times = 1) => removed.set(`${from}  ->  ${to}`, (removed.get(`${from}  ->  ${to}`) ?? 0) + times)
function swap(from, to) {
  if (!from) return
  const parts = text.split(from)
  if (parts.length > 1) note(from, to, parts.length - 1)
  text = parts.join(to)
}
function swapAll(pattern, to) {
  text = text.replace(pattern, (found) => {
    const next = typeof to === 'function' ? to(found) : to
    note(found.length > 70 ? `${found.slice(0, 20)}... (${found.length} characters)` : found, next)
    return next
  })
}
const access = flows.map(({ id }) => get[`/api/workflows/${id}`]?.access).filter(Boolean)
const inLibrary = flows[0]?.path.split('workflows/')[0]
const library = () => inLibrary && swap(`${inLibrary}workflows/`, 'workflows/')
// Given as a relative path, the library is also the end of the whole ones, so those go first.
if (inLibrary?.startsWith('/')) library()
for (const { configFile } of access) swap(configFile.split('/workflows/')[0], '~/wee')
library()
for (const { workspaceRoot } of access) if (workspaceRoot.startsWith('/')) swap(workspaceRoot, `~/${workspaceRoot.split('/').pop()}`)
swapAll(/(\/private)?(\/(Users|home)\/|\/tmp\/claude|\/var\/folders\/)[^\s"'`\\<>,;)]*/g, (path) => `~/${path.split('/').pop()}`)
const git = (key) => {
  try {
    return execFileSync('git', ['config', '--global', key], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}
for (const name of [git('user.email'), git('user.name'), os.hostname().replace(/\.local$/, '')]) swap(name, 'you')
swapAll(new RegExp(`\\b${os.userInfo().username}\\b`, 'gi'), 'you')
swapAll(/\b(sk-[\w-]{16,}|gh[a-z]_\w{20,}|github_pat_\w{20,}|xox[a-z]-[\w-]{10,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+)/g, '[removed]')
swapAll(/Bearer [\w.~+/-]{16,}=*/g, 'Bearer [removed]')

if (names(text)) {
  const found = Object.entries(JSON.parse(text).get).filter(([, value]) => names(value)).map(([path]) => path)
  console.error(`\nSTOPPED: a name that must not be on the site is still in:\n  ${found.join('\n  ')}`)
  process.exit(1)
}

// ---- Say each long thing once ------------------------------------------------------------------------

const clean = JSON.parse(text)
const seen = new Map()
const long = (value) => value !== null && (typeof value === 'object' || typeof value === 'string') && JSON.stringify(value).length > 160
function count(value) {
  if (!long(value)) return
  const key = JSON.stringify(value)
  seen.set(key, (seen.get(key) ?? 0) + 1)
  if (seen.get(key) === 1 && typeof value === 'object') Object.values(value).forEach(count)
}
count(clean.get)
const shared = []
const place = new Map()
function pack(value) {
  const inside = () =>
    Array.isArray(value) ? value.map(pack) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v)])) : value
  if (!long(value)) return inside()
  const key = JSON.stringify(value)
  if (seen.get(key) === 1) return inside()
  if (!place.has(key)) {
    place.set(key, shared.push(null) - 1)
    shared[place.get(key)] = inside()
  }
  return { '=': place.get(key) }
}
const packed = JSON.stringify({ last: clean.last, get: pack(clean.get), shared })
writeFileSync(out, packed)

// ---- Report ----------------------------------------------------------------------------------------------

console.log('\nReplaced:')
for (const [what, times] of removed) console.log(`  ${times} x  ${what}`)
if (removed.size === 0) console.log('  nothing')
const all = (pattern) => [...new Set(text.match(pattern) ?? [])]
console.log(`\nStill named, look at these:`)
console.log(`  hosts: ${all(/https?:\/\/[\w.:-]+/g).join(', ') || 'none'}`)
console.log(`  repositories: ${all(/github\.com\/(repos\/)?[\w-]+\/[\w.-]+/g).join(', ') || 'none'}`)
console.log(`  addresses: ${all(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi).join(', ') || 'none'}`)
console.log('\nWhat a visitor can do:')
let missing = false
for (const flow of flows) {
  const now = JSON.stringify(clean.get[`/api/workflows/${flow.id}`].workflow)
  const own = runs.filter((run) => run.workflowPath === flow.path)
  const same = own.map((run) => clean.get[`/api/executions/${run.id}`]).filter((audit) => JSON.stringify(audit.workflow) === now)
  const firstEnd = ({ events }) => events[events.findIndex((e) => e.type === 'ExecutionFinished')]?.payload.state
  const plays = same.filter((audit) => ['paused', 'succeeded'].includes(firstEnd(audit)) && !audit.events.some((e) => e.type === 'CacheHit'))
  const events = same.flatMap((audit) => audit.events)
  const waits = events.some((e) => e.type === 'ApprovalRequested')
  const problems = [
    plays.length === 0 && 'NO RUN TO PLAY: none of this version reached its end or its approval without the cache',
    waits && !events.some((e) => e.type === 'ApprovalGranted') && 'no approved run',
    waits && !events.some((e) => e.type === 'ApprovalChangesRequested') && 'no run with a change request',
  ].filter(Boolean)
  missing ||= plays.length === 0
  console.log(`  ${flow.id}: ${own.length} runs in history, ${same.length} of the current version, ${plays.length} can play; notes answered: ${events.filter((e) => e.type === 'ApprovalChangesRequested').map((e) => JSON.stringify(e.payload.feedback)).join(', ') || 'none'}`)
  for (const problem of problems) console.log(`    ! ${problem}`)
}
console.log(`\n${out}: ${(packed.length / 1024).toFixed(0)} KB, ${(gzipSync(packed).length / 1024).toFixed(0)} KB gzipped, ${runs.length} runs, ${flows.length} workflows`)
if (Buffer.byteLength(packed) > 700 * 1024) console.log('! over the 700 KB target: leave out some runs by naming their ids after the file name')
if (missing) process.exitCode = 1
