import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flows } from './picture.ts'

test('the globe shows the workflows as their files link them', () => {
  assert.deepEqual(flows.map(({ steps }) => steps.length), [8, 7, 5, 8])
  assert.deepEqual(flows.map(({ steps }) => Math.max(...steps.map(({ column }) => column)) + 1), [4, 6, 5, 5])
  for (const { steps, wires } of flows)
    for (const [i, { column }] of steps.entries()) assert.ok(!column || wires.some(([, to]) => to === i), 'a step with no wire to it')
  // The app's canvas has the same names, and in the same order.
  const reads = flows[0].steps.filter(({ column }) => !column).sort((a, b) => a.row - b.row)
  assert.deepEqual(reads.map(({ name }) => name), ['Read Code Rules', 'Read Change', 'Read Checklist'])
})
