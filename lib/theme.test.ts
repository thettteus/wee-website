import assert from 'node:assert/strict'
import { test } from 'node:test'
import { between, type Pair } from './theme.ts'

test('a color goes from one theme to the other', () => {
  const pair: Pair = ['#ffffff', '#102030']
  assert.equal(between(pair, 0), '#ffffff')
  assert.equal(between(pair, 1), '#102030')
  assert.equal(between(pair, 0.5), 'rgb(136 144 152)')
})
