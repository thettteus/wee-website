import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { demo } from './demo.ts'

const { get } = JSON.parse(readFileSync('public/app/fixtures.json', 'utf8'))

// A new recording can word things differently, and the guide would say what is not on the screen.
for (const { id, waiting, done, worked } of demo)
  test(`${id}: the guide tells what the recorded run in the app did`, () => {
    const { recorded, approval } = JSON.parse(readFileSync(`content/runs/${id}.json`, 'utf8'))
    assert.doesNotMatch(`${waiting}${done}${worked}`, /null|NaN|\b0 /)
    assert.equal(!!waiting, !!approval)
    assert.ok(get[`/api/executions/${recorded.run}`], `${recorded.run} is not in the app`)
  })

test('the first one waits for a person', () => assert.ok(demo[0].waiting))
