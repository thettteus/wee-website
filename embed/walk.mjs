#!/usr/bin/env node
// Walks the demo in Chrome as a visitor would, in a frame of a page on the same origin, and stops on what is wrong.
// usage: node walk.mjs <build folder> <folder for screenshots> [workflow]
// One workflow (the first, if none is given) is walked in every way. It must ask for one approval only. The others go to their end.
// $PLAYWRIGHT is a folder where playwright is installed. The site itself does not need it.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize, resolve } from 'node:path'

const [dir, proof] = process.argv.slice(2, 4).map((path) => resolve(path))
if (!dir || !proof) {
  console.error('usage: node walk.mjs <build folder> <folder for screenshots> [workflow]')
  process.exit(2)
}
mkdirSync(proof, { recursive: true })
const { chromium } = createRequire(`${resolve(process.env.PLAYWRIGHT ?? '.')}/`)('playwright')
const { get, shared } = JSON.parse(readFileSync(join(dir, 'fixtures.json'), 'utf8'))
const whole = (value) => ('=' in value ? shared[value['=']] : value)
const { ask, lines } = get['POST /api/author']
const drafted = whole(lines.at(-1)[1].result.draft.workflow).id
const flows = get['/api/workflows'].map(({ id }) => id).filter((id) => id !== drafted).sort((a, b) => (b === process.argv[4]) - (a === process.argv[4]) || (a < b ? -1 : 1))

// ---- A page with the demo in a frame, as the site has it ----

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' }
const server = createServer(async (req, res) => {
  const { pathname, searchParams: q } = new URL(req.url, 'http://site')
  if (pathname === '/favicon.ico') return res.writeHead(204).end()
  if (pathname === '/') {
    res.setHeader('content-type', 'text/html')
    return res.end(`<!doctype html><html data-theme="${q.get('theme')}"><meta name="viewport" content="width=device-width"><title>site</title><body style="margin:0;height:3000px">
      <script>window.said = []; addEventListener('message', (e) => said.push(e.data)); localStorage.setItem('theme', 'site')</script>
      <iframe id="app" title="wee" style="border:0;display:block;width:${q.get('w')}px;height:${q.get('h')}px" src="/app/?${q.get('app')}"></iframe>`)
  }
  try {
    const file = normalize(pathname === '/app/' ? 'index.html' : pathname.replace(/^\/app\//, ''))
    const body = await readFile(join(dir, file))
    res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream')
    res.end(body)
  } catch {
    res.writeHead(404).end('not found')
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const site = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch({ channel: 'chrome' })

// ---- What a visitor does ----

const wrong = []
async function visit({ w = 1100, h = 620, theme = 'light', opens = 'guide=1', open, name, ...context }) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...context })).newPage()
  page.setDefaultTimeout(40_000)
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && wrong.push(`${name}: console: ${m.text().slice(0, 200)}`))
  page.on('pageerror', (e) => wrong.push(`${name}: ${e.message.slice(0, 200)}`))
  page.on('request', (r) => !/^(data|blob):/.test(r.url()) && !r.url().startsWith(site) && wrong.push(`${name}: left the page: ${r.url()}`))
  await page.goto(`${site}/?w=${w}&h=${h}&theme=${theme}&app=${encodeURIComponent(open ? `open=${open}&${opens}` : opens)}`)
  const app = page.frameLocator('#app')
  const said = (what, times = 1) => page.waitForFunction(([what, times]) => window.said.filter((m) => m.wee === what || m.what === what).length >= times, [what, times])
  const button = (label) => app.getByRole('button', { name: label, exact: typeof label === 'string' })
  await said('ready')
  let shots = 0
  return {
    page,
    app,
    said,
    button,
    tell: (message) => page.evaluate((message) => document.querySelector('#app').contentWindow.postMessage(message, location.origin), message),
    shot: async (what) => {
      await page.evaluate(() => scrollTo(0, 0)) // Playwright scrolls the page when it tries a click again
      await page.waitForTimeout(900) // panels move for a moment
      await page.screenshot({ path: join(proof, `${name}-${++shots}-${what}.png`) })
    },
    run: async () => {
      await app.locator('.workflow-actions .btn-primary').click()
      await app.getByRole('dialog').getByRole('button', { name: 'Run', exact: true }).click()
    },
    /** Waits for the approval and checks that its buttons are on the screen, without scrolling, with room to read. */
    review: async () => {
      await button('Approve this step').waitFor()
      await page.waitForTimeout(900)
      for (const label of ['Reject', 'Request changes', 'Approve this step']) {
        const box = await button(label).boundingBox()
        assert(box && box.y >= 0 && box.y + box.height <= h && box.x >= 0 && box.x + box.width <= w, `${name}: "${label}" is off the screen`)
      }
      const file = await app.locator('.review-payload').boundingBox()
      const read = Math.min(file.y + file.height, (await button('Reject').boundingBox()).y) - file.y
      assert(read >= 80, `${name}: only ${read} px to read what is reviewed`)
    },
    /** How the run goes, in the words of its one line. */
    state: (words) => app.locator('.activity-dock-toggle', { hasText: words }).waitFor(),
    /** Run activity opens only when a person opens it, and has the button to run again. */
    again: async () => {
      const line = app.locator('.activity-dock-toggle')
      if ((await line.getAttribute('aria-expanded')) === 'false') await line.click()
      await button('Re-run').click()
    },
    frame: page.frames().find((f) => f.url().includes('/app/')),
  }
}
// ---- What is checked, each in a visit of its own ----

const first = flows[0]
const steps = {
  [`${first} opens with every step in view`]: async () => {
    const [w, h] = [1360, 568] // the frame on the site, in a laptop's window
    const { app, shot } = await visit({ name: 'open', open: first, w, h })
    for (const box of await app.locator('.react-flow__node').evaluateAll((all) => all.map((node) => node.getBoundingClientRect().toJSON())))
      assert(box.left >= 0 && box.right <= w && box.top >= 0 && box.bottom <= h, 'a step is cut off')
    await shot('open')
  },
  'the wheel moves the page, also after a click in the app, and with Control it zooms': async () => {
    const { page, app } = await visit({ name: 'wheel', open: first })
    const zoom = () => app.locator('.react-flow__viewport').evaluate((x) => new DOMMatrix(getComputedStyle(x).transform).a)
    const wheel = async () => {
      await page.mouse.wheel(0, 200)
      await page.waitForTimeout(400)
      const now = await page.evaluate(() => scrollY)
      await page.evaluate(() => scrollTo(0, 0))
      return now
    }
    const before = await zoom()
    await page.mouse.move(700, 480)
    assert.equal(await wheel(), 200)
    await page.mouse.click(700, 480)
    assert.equal(await wheel(), 200)
    assert.equal(await zoom(), before)
    await page.keyboard.down('Control')
    assert.equal(await wheel(), 0)
    await page.keyboard.up('Control')
    assert((await zoom()) < before, 'the canvas did not zoom')
  },
  'what is worked out here is what the server said': async () => {
    const { frame } = await visit({ name: 'derive', open: first })
    const different = await frame.evaluate(async () => {
      const read = async (path) => (await fetch(path)).json()
      const found = []
      for (const summary of await read('/api/executions')) {
        const audit = await read(`/api/executions/${summary.id}`)
        const mine = weeDemo.derive(summary.id)
        for (const key of ['state', 'spentTokens', 'spentCostUsd', 'startedAt', 'durationMs', 'aiMs', 'toolMs', 'waitMs'])
          // The server adds up finer times than the milliseconds kept here.
          if (key.endsWith('Ms') ? Math.abs((summary[key] ?? 0) - mine.summary[key]) > 10 : (summary[key] ?? 0) !== (mine.summary[key] ?? 0)) found.push(`${summary.id} ${key}: ${summary[key]}, here ${mine.summary[key]}`)
        for (const [id, node] of Object.entries(audit.nodes))
          for (const key of ['state', 'hash', 'content', 'tokens', 'error']) if ((node[key] ?? '') !== (mine.audit.nodes[id][key] ?? '')) found.push(`${summary.id} ${id} ${key}`)
      }
      return found
    })
    assert.deepEqual(different, [])
  },
  'run, watch, approve, read the file': async () => {
    const { page, app, button, said, state, run, review, shot, tell } = await visit({ name: 'approve', open: first })
    await run()
    await page.waitForTimeout(4000)
    await shot('running')
    await review()
    await shot('approval')
    const file = (await app.locator('.review-payload').innerText()).trim().split('\n').at(-1).slice(0, 40)
    await button('Approve this step').click()
    await said('finished')
    await state('Succeeded in')
    await shot('finished')
    // An approved step asks for nothing any more.
    assert.equal(await app.locator('.notification-toast').count(), 0)
    await button('Notifications').waitFor()
    await tell({ wee: 'press', what: 'read' })
    await app.getByRole('dialog').getByText(file).first().waitFor()
    await shot('file')
  },
  'a text changed by hand is saved, and the next run asks again': async () => {
    const { page, app, button, said, state, run, again, review, shot, tell } = await visit({ name: 'edit', open: first })
    await run()
    await review()
    await button('Edit file').click()
    await app.locator('.review-panel textarea').fill('# Mine\n\nOnly this line.')
    await button('Approve with my edits').click()
    await said('finished')
    await state('Succeeded in')
    await tell({ wee: 'press', what: 'read' })
    await app.getByRole('dialog').getByRole('heading', { name: 'Mine' }).waitFor()
    await shot('file')
    await page.keyboard.press('Escape')
    await again()
    await review()
  },
  'an approval that answers later runs too, until it is taken back': async () => {
    const { page, app, button, said, state, run, again, review, shot, frame } = await visit({ name: 'standing', open: first })
    await run()
    await review()
    await app.getByRole('checkbox', { name: /^Don't ask again to / }).check()
    await shot('ticked')
    await button('Approve this step').click()
    await said('finished')
    await again()
    await said('finished', 2)
    await state('Succeeded in')
    assert.equal(await page.evaluate(() => said.filter((m) => m.what === 'waiting').length), 1, 'the second run asked')
    const { entry } = await frame.evaluate(async (id) => (await fetch(`/api/workflows/${id}`)).json(), first)
    await app.locator(`.react-flow__node[data-id="${entry.standing[0].nodeId}"]`).click()
    await button('Ask again').waitFor()
    await shot('settings')
    await button('Ask again').click()
    await button('Ask again').waitFor({ state: 'detached' })
    await again()
    // The review takes the place of the step's settings by itself, unless someone is writing in them.
    await review()
    await shot('asks-again')
  },
  'request changes, then approve': async () => {
    const { app, button, said, state, run, review, shot } = await visit({ name: 'changes', open: first })
    await run()
    await review()
    await button('Request changes').click()
    assert((await app.locator('.review-panel-form textarea').inputValue()).length > 0, 'no recorded note is offered')
    await shot('note')
    await app.locator('.review-panel-form textarea').fill('Please make it shorter')
    await button(/^Send to/).click()
    await said('request-changes')
    await review()
    await shot('second-review')
    await button('Approve this step').click()
    await said('finished')
    await state('Succeeded in')
  },
  'reject, and run it again': async () => {
    const { button, said, state, run, again, review, shot } = await visit({ name: 'reject', open: first })
    await run()
    await review()
    await button('Reject').click()
    await button('Reject and stop run').click()
    await said('reject')
    await state('Rejected at')
    await shot('rejected')
    await again()
    await review()
  },
  'cancel, and resume a cancelled run': async () => {
    const { page, button, state, run, review } = await visit({ name: 'cancel', open: first })
    await run()
    await page.waitForTimeout(3000)
    await button('Cancel').click()
    await state('Cancelled after')
    await button('Resume').click()
    await review()
  },
  'the assistant drafts the recorded sentence, and the saved draft runs': async () => {
    const { app, button, said, state, run, review, shot } = await visit({ name: 'draft', open: first })
    await button('New workflow').click()
    await button('Draft with AI').click()
    await app.locator('.assistant textarea').fill(whole(ask).description)
    await button('Send').click()
    await button('Create workflow').click()
    await shot('saved')
    await run()
    await review()
    await button('Approve this step').click()
    await said('finished')
    await state('Succeeded in')
  },
  'the page changes the theme and the workflow without a reload': async () => {
    const { page, app, frame, shot, tell } = await visit({ name: 'theme', open: first })
    await page.evaluate(() => void (document.documentElement.dataset.theme = 'dark'))
    await app.locator('html[data-theme=light]').waitFor()
    if (flows[1]) {
      await tell({ wee: 'open', id: flows[1] })
      const id = await frame.evaluate(async (id) => (await (await fetch(`/api/workflows/${id}`)).json()).workflow.nodes[0].id, flows[1])
      await app.locator(`.react-flow__node[data-id="${id}"]`).waitFor()
    }
    await shot('second-workflow-light')
  },
  'a reload starts again, and the site keeps its own storage': async () => {
    const { page, said, run } = await visit({ name: 'reload', open: first })
    const count = () => page.frames().find((f) => f.url().includes('/app/')).evaluate(async () => (await (await fetch('/api/executions')).json()).length)
    const before = await count()
    await run()
    await said('run')
    assert.equal(await count(), before + 1)
    assert.deepEqual(await page.evaluate(() => [{ ...localStorage }, { ...sessionStorage }]), [{ theme: 'site' }, {}])
    await page.reload()
    await said('ready')
    assert.equal(await count(), before)
  },
  'the same path on a phone, dark on a light page': async () => {
    const [w, h] = [336, 560] // the frame on the site, on a small phone
    const phone = await visit({ name: 'phone', open: first, w, h, theme: 'light', hasTouch: true, isMobile: true })
    await phone.shot('open')
    await phone.tell({ wee: 'press', what: 'run' }) // as the guide does, for the app's own button is not in this view
    const inView = (status) =>
      phone.app.locator(`.step-card[data-status="${status}"]`).evaluateAll((all) => all.length > 0 && all.every((step) => {
        const { left, top, right, bottom } = step.getBoundingClientRect()
        return left >= 0 && top >= 0 && right <= document.documentElement.clientWidth && bottom <= document.documentElement.clientHeight
      }))
    await phone.page.waitForTimeout(4000)
    assert(await inView('running'), 'the camera is not at the steps that work')
    await phone.shot('running')
    await phone.review()
    await phone.shot('approval')
    await phone.button('Approve this step').click()
    await phone.said('finished')
    await phone.page.waitForTimeout(1200)
    assert(await inView('succeeded'), 'the camera did not come back at the end')
    await phone.shot('finished')
  },
}
for (const open of flows.slice(1)) {
  steps[`${open} runs to its end, and once more without a question`] = async () => {
    const { page, app, button, said, state, run, again, review, shot, tell } = await visit({ name: open, open })
    await shot('open')
    await run()
    // A command and a file each ask on their own.
    const over = said('finished').then(() => true)
    let asked = 0
    while (!(await Promise.race([review(), over]))) {
      asked++
      await app.getByRole('checkbox', { name: /^Don't ask again to / }).check()
      await shot('approval')
      await button('Approve this step').click()
      await button('Approve this step').waitFor({ state: 'detached' })
    }
    await state('Succeeded in')
    // The guide offers to open what came out, also when nothing was saved.
    await tell({ wee: 'press', what: 'read' })
    await app.getByRole('dialog').waitFor()
    await shot('result')
    await page.keyboard.press('Escape')
    await again()
    await said('finished', 2)
    await state('Succeeded in')
    assert.equal(await page.evaluate(() => said.filter((m) => m.what === 'waiting').length), asked, 'the second run asked')
    assert.equal(await app.getByText('Approved in an earlier run').count(), asked)
    await shot('unasked')
  }
  steps[`${open}: cancel after a command ran, and resume`] = async () => {
    const { page, button, said, state, run, review, frame } = await visit({ name: `${open}-cancel`, open })
    const { workflow } = await frame.evaluate(async (id) => (await fetch(`/api/workflows/${id}`)).json(), open)
    if (!workflow.nodes.some(({ tool }) => tool?.toolName === 'terminal')) return
    await run()
    await review()
    await button('Approve this step').click()
    await page.waitForTimeout(1500)
    await button('Cancel').click()
    await state('Cancelled after')
    await button('Resume').click()
    await said('waiting', 2)
    await review()
  }
}
const left = Object.entries(steps)
// A few at a time: the runs wait more than they work.
const lane = async () => {
  for (let next; (next = left.shift()); ) {
    const from = Date.now()
    await next[1]()
    console.log(`ok  ${next[0]} (${((Date.now() - from) / 1000).toFixed(0)} s)`)
  }
}
try {
  await Promise.all(Array.from({ length: 6 }, lane))
  assert.deepEqual(wrong, [], 'errors, warnings or requests to other places')
  console.log(`\nAll good. Look at the screenshots in ${proof}`)
} catch (error) {
  console.error(`\nWRONG: ${error.message}`, wrong)
  process.exitCode = 1
} finally {
  await browser.close()
  server.close()
}
