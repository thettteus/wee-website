import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changed } from './changed.ts'

test('the pieces make both lines again', () => {
  for (const [line, newLine] of [
    ['send(cents / 100 );', 'send(cents );'], // the space is at both ends of what goes away
    ['fetch(url, { body });', 'fetch(url, { body, signal });'],
    ['same', 'same'],
    ['', 'new'],
  ]) {
    const [before, gone, added, after] = changed(line, newLine)
    assert.equal(before + gone + after, line)
    assert.equal(before + added + after, newLine)
  }
})
