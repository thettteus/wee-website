import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { checks, errors, issue, jobs, log, missing, notes, repeat, rules, told } from './jobs.ts'

// A new recording can word things differently, and the page would just show less.
test('the cards show what the runs found', () => {
  assert(checks.some(({ aRule }) => aRule === 'Timeouts'))
  assert.equal(missing.length, 2)
  for (const { aRule } of [...checks, ...missing]) assert.ok(rules[aRule], aRule)
  assert.equal(log.filter(({ mine }) => mine).length, errors.times)
  assert.ok(issue.length > 10 && repeat.length > 2)
  // Each sentence names the part of the shop that its commit does.
  assert.deepEqual(notes.map((line) => line.match(/\(\w+\)/)![0]), told.map(({ about }) => about.match(/\(\w+\)/)![0]))
})

// A fix that is not in the diff would be made up.
test('every line the review talks about is in the diff', () => {
  const diff = jobs[0].run.inputs.find(({ name }) => name.endsWith('.diff'))!.text
  for (const { line, newLine } of checks) {
    assert.ok(diff.includes(line))
    assert.notEqual(line, newLine)
  }
})

for (const { id, run, waiting, command } of jobs)
  test(`${id}: it waits for a person, and can be downloaded`, () => {
    assert.ok(run.approval.payload && run.revisions[0].feedback)
    assert.doesNotMatch(waiting, /undefined|NaN|\b0 /)
    assert.equal(!!command, run.steps.some(({ kind }) => kind === 'terminal'))
    assert.ok(existsSync(`public/workflows/${id}.zip`))
  })
