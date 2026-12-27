import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commits, flows } from '../content/picture.ts'
import { belt, go, ground, HALF, SIGN, since, type Run } from './globe.ts'

const around = belt(flows)
const { work, steps, wires } = around
/** How far apart two places are, as a bee flies. */
const apart = ([a, b]: number[], [c, d]: number[]) => Math.acos(Math.min(1, Math.sin(b) * Math.sin(d) + Math.cos(b) * Math.cos(d) * Math.cos(a - c)))

test('the workflows go once around the globe, and no step stands on another', () => {
  assert.deepEqual(work.map(({ length }) => length), [4, 6, 5, 5])
  assert.deepEqual(steps.filter(({ waits }) => waits).map(({ name }) => name), ['Save Review', 'Save Issue', 'Save Notes', 'Save Review'])
  assert.ok(steps.every(({ at }) => at[0] < 2 * Math.PI))
  for (const [i, a] of steps.entries()) for (const b of steps.slice(i + 1)) assert.ok(apart(a.at, b.at) > 3.5 * HALF, `${a.name} and ${b.name}`)
  assert.ok(wires.every(({ share }) => share[0] === 0 && share.at(-1) === 1 && share.every((n, i) => !i || n > share[i - 1])))
  for (const { flow, stop, line } of wires) assert.ok(steps.some((step) => step.flow === flow && step.stop === stop + 1 && apart(step.at, line.at(-1)!) < 1e-6))
})

test('the commits leave the steps free', () => {
  for (const small of [false, true]) {
    const { signs, list } = ground(commits, around, small)
    assert.equal(list.length % SIGN, 0)
    assert.ok(list.length / SIGN > 3000)
    for (let i = 0; i < list.length; i += SIGN) {
      assert.ok(signs[list[i + 2]])
      for (const { at } of steps) assert.ok(apart([list[i], list[i + 1]], at) > HALF * 1.5)
    }
  }
})

test('a run goes on by itself, waits for a person, and starts again', () => {
  const run: Run = { stop: 0, phase: 'work', past: 0, approved: false }
  const pass = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) go(run, 1 / 60, work[0])
  }
  pass(0.6)
  assert.deepEqual([run.stop, run.phase], [0, 'walk'])
  assert.deepEqual([0, 1, 2].map((stop) => since(run, stop, work[0])).map((n) => Math.sign(n) * Math.min(9, Math.round(Math.abs(n) * 10))), [6, -1, -9])
  pass(2.8)
  assert.deepEqual([run.stop, run.phase], [3, 'wait'])
  pass(2)
  assert.deepEqual([run.stop, run.phase], [3, 'wait'])
  Object.assign(run, { phase: 'rest', past: 0, approved: true })
  pass(2.1)
  assert.deepEqual([run.stop, run.phase, run.approved], [0, 'work', false])
  const seen = new Set<number>()
  for (let i = 0; i < 40; i++) {
    pass(1)
    seen.add(run.stop)
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3], 'without a person it goes around too')
})
