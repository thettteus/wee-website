import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { attempts } from './attempts.ts'

const recorded = readFileSync('content/runs/attempts.txt', 'utf8')

test('every answer on the page is one that wee gave', () => {
  for (const { says, target } of attempts) {
    assert.ok(recorded.includes(says), says)
    assert.ok(recorded.includes(target), target)
  }
})

test('the lines on the page are the ones the runs had, with their numbers', () => {
  const real = {
    'wee.yaml': recorded.split('$ cat wee.yaml\n')[1],
    // The runs had a lower limit, as the recording says.
    'workflow.yaml': readFileSync('content/workflows/pull-request/workflow.yaml', 'utf8').replace('maxTokens: 30000', 'maxTokens: 3000'),
  }
  for (const { file, from, lines } of attempts) {
    const mine = lines.split('\n')
    assert.deepEqual(mine, real[file].split('\n').slice(from - 1, from - 1 + mine.length))
  }
})
