import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { draft } from './draft.ts'

const page = readFileSync('components/Ways.tsx', 'utf8')

test('the page says what was recorded', () => {
  assert.ok(page.includes(`wrote this draft in ${Math.round(draft.took / 1000)} s on a laptop, for $${draft.cost}.`))
  assert.ok(page.includes("'up to $0.05, 8000 tokens, 60s, 1 retry per step'"))
  for (const limit of ['"maxCostUsd": 0.05', '"maxTokens": 8000', '"maxDurationMs": 60000']) assert.ok(draft.text.includes(limit), limit)
  assert.ok(draft.text.includes(draft.reply))
})

test('the app says which part of the answer is written, from its reply on', () => {
  const [places, words] = [draft.says.map(([from]) => from), draft.says.map(([, what]) => what)]
  assert.equal(words[0], 'its reply')
  assert.ok(places.every((from, i) => from <= draft.text.length && (!i || from > places[i - 1])))
  for (const step of ['Read Issue', 'Classify', 'Save Label']) {
    assert.ok(page.includes(`name: '${step}'`), step)
    assert.ok(words.includes(step), step)
  }
})
