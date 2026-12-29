// Runs before the wee web app and answers its API from recorded runs, inside the page.
// Nothing here reaches a server. See README.md for what is recorded and what is simulated.
;(() => {
  const KIND = 'This is a demo with recorded runs. Install wee to do this.'
  const FIRST_PART = 13_000 // ms a visitor waits for the first part of a run, whatever it took when recorded
  const LATER_PART = 6_000 // the same, after a decision
  const DRAFT = 5_500 // the same, while the assistant writes
  const here = location.origin
  const query = new URLSearchParams(location.search)
  const realFetch = window.fetch.bind(window)
  const own = (name, value) => Object.defineProperty(window, name, { configurable: true, writable: true, value })
  const framed = window.parent !== window // on the landing page, not in a tab of its own
  const tell = (message) => framed && window.parent.postMessage(message, here)

  // ---- A browser of its own: nothing is kept, and nothing asks for permission ----

  for (const name of ['localStorage', 'sessionStorage']) {
    const kept = new Map()
    own(name, {
      getItem: (key) => kept.get(String(key)) ?? null,
      setItem(key, value) {
        kept.set(String(key), String(value))
        if (String(key).startsWith('wee.editor:')) onTop(String(value))
      },
      removeItem: (key) => void kept.delete(String(key)),
      clear: () => kept.clear(),
      key: (i) => [...kept.keys()][i] ?? null,
      get length() {
        return kept.size
      },
    })
  }
  localStorage.setItem('wee.assistant', 'hidden')
  own('Notification', undefined)

  // What the app brings into view moves the app. The page around it stays where the visitor left it.
  if (framed) {
    const focus = HTMLElement.prototype.focus
    HTMLElement.prototype.focus = function () {
      if (document.hasFocus()) focus.call(this, { preventScroll: true })
    }
    Element.prototype.scrollIntoView = function () {
      for (let box = this.parentElement; box && box !== document.body; box = box.parentElement) {
        const [inner, outer] = [this.getBoundingClientRect(), box.getBoundingClientRect()]
        box.scrollLeft += Math.min(0, inner.left - outer.left) || Math.max(0, inner.right - outer.right)
        box.scrollTop += Math.min(0, inner.top - outer.top) || Math.max(0, inner.bottom - outer.bottom)
      }
    }
  }

  /** The app saves its open tabs whenever they change. So the page knows which workflow the visitor looks at. */
  let top
  function onTop(saved) {
    const active = /^\{"activeDocumentId":"([^"]+)"/.exec(saved)?.[1]
    if (active === top) return
    top = active
    const workflow = JSON.parse(saved).documents.find(({ id }) => id === active)?.libraryId
    if (!workflow) return
    const run = [...runs.values()].findLast(({ take, audit }) => take && audit.workflow.id === workflow)
    point(!run ? 'run' : pending(run) ? 'review' : '')
    tell({ wee: 'event', what: 'open', workflow })
  }

  // The app follows the system's theme. On the page it wears the other one than the page.
  const realMedia = window.matchMedia.bind(window)
  const system = realMedia('(prefers-color-scheme: dark)')
  const page = framed ? parent.document.documentElement : undefined
  const themeNow = () => ((page?.dataset.theme ?? (system.matches ? 'dark' : 'light')) === 'dark') !== framed ? 'dark' : 'light'
  const dark = Object.assign(new EventTarget(), { media: '(prefers-color-scheme: dark)', matches: themeNow() === 'dark' })
  system.addEventListener('change', () => setTheme(themeNow()))
  if (page) new MutationObserver(() => setTheme(themeNow())).observe(page, { attributeFilter: ['data-theme'] })
  own('matchMedia', (q) => (q.includes('prefers-color-scheme') ? dark : realMedia(q)))
  document.documentElement.dataset.theme = dark.matches ? 'dark' : 'light'
  let softly
  function setTheme(theme) {
    document.documentElement.dataset.softly = ''
    clearTimeout(softly)
    softly = setTimeout(() => delete document.documentElement.dataset.softly, 700)
    dark.matches = theme === 'dark'
    dark.dispatchEvent(new Event('change'))
    // Someone who chose a theme in the app follows the page again through the app's own button.
    setTimeout(() => {
      if (dark.matches === (theme === 'dark') && document.documentElement.dataset.theme !== theme) document.querySelector(`[aria-label="Switch to ${theme} theme"]`)?.click()
    }, 50)
  }
  /** The app's colors go from one theme to the other as softly and as long as the page's (app/globals.css of the
   *  site), and those of words fast, in the middle. The browser can do that once it knows that they are colors. */
  function soften() {
    if (!window.CSS?.registerProperty || realMedia('(prefers-reduced-motion: reduce)').matches) return
    const named = new Set()
    const read = (rules) => {
      for (const rule of rules) {
        if (rule.selectorText?.includes('[data-theme')) for (const name of rule.style) if (name.startsWith('--')) named.add(name)
        if (rule.cssRules) read(rule.cssRules)
      }
    }
    for (const sheet of document.styleSheets) read(sheet.cssRules)
    const now = getComputedStyle(document.documentElement)
    const colors = [...named].filter((name) => CSS.supports('color', now.getPropertyValue(name).trim() || 'none'))
    for (const name of colors) CSS.registerProperty({ name, syntax: '<color>', inherits: true, initialValue: 'transparent' })
    const ways = colors.map((name) => `${name} ${/text|contrast|word/.test(name) ? '90ms linear 120ms' : '500ms ease'}`)
    const sheet = new CSSStyleSheet()
    // What has the other theme's colors inside the app goes the same way, and no color goes its own way after them.
    const moves = 'transform, translate, scale, rotate, opacity, visibility, width, height, left, top, inset, clip-path'
    sheet.replaceSync(`
      [data-softly] *, [data-softly] ::before, [data-softly] ::after { transition-property: ${moves} !important }
      :root[data-softly], [data-softly] .step-card[data-step='ai'] { transition: ${ways} !important }
    `)
    document.adoptedStyleSheets.push(sheet)
  }

  /** On a phone the frame is a view of the app: no finger moves the canvas or presses what floats over it, so that
   *  stays out, and a camera shows the whole workflow, goes to the steps at work and comes back at the end. */
  const small = realMedia('(width < 45rem)')
  // The app keeps 296 px of its height for what floats over the canvas (room() in ui/src/core/layout.ts). Here it is 136.
  if (framed) Object.defineProperty(window, 'innerHeight', { get: () => document.documentElement.clientHeight + (small.matches ? 160 : 0) })
  function film() {
    if (!framed) return
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`@media (width < 45rem) {
      :root { --dock-bottom: 0px }
      .dock, .workflow-actions, .step-dock, .assistant-tab, .editor-tab-icon-button, .timeline-dock:not([data-expanded='true']) .btn { display: none !important }
      /* The one line about the run comes with the run. A review has the whole frame. */
      [data-guide='run'] .timeline-dock,
      .canvas-column:has(.inspector-dock:not([hidden])) > .app-toolbar,
      .canvas-column:has(.inspector-dock:not([hidden])) > .timeline-dock { display: none }
      .canvas-row > .inspector-dock { margin-block: 12px !important }
      .react-flow__viewport { transform: var(--camera) !important; transition: transform 900ms cubic-bezier(0.45, 0, 0.15, 1) }
      .review-panel-form textarea { font-size: 16px } /* with smaller words an iPhone zooms the page */
      @media (prefers-reduced-motion: reduce) { .react-flow__viewport { transition: none } }
    }`)
    document.adoptedStyleSheets.push(sheet)
    let seen = [] // the steps it went to
    const aim = () => {
      const steps = [...document.querySelectorAll('.react-flow__node')]
      const busy = steps.filter((step) => /running|paused/.test(step.querySelector('.step-card')?.dataset.status))
      const run = runs.get(app.useLive.getState().activeTabId)
      // It stays while one of them still works, and between two steps.
      if (!steps.length || (busy.length ? busy.every((step) => seen.includes(step)) : run && !over(run))) return
      seen = busy
      const [width, height] = [document.documentElement.clientWidth, document.documentElement.clientHeight]
      // The name of the workflow, the state of the run, and some air.
      const [top, bottom, side] = [70, document.querySelector('.timeline-dock')?.checkVisibility() ? 66 : 16, 16]
      const boxes = (busy.length ? busy : steps).map((step) => {
        const { e: x, f: y } = new DOMMatrix(step.style.transform)
        return [x, y, x + step.offsetWidth, y + step.offsetHeight]
      })
      const [x, y] = [0, 1].map((i) => Math.min(...boxes.map((box) => box[i])))
      const [w, h] = [2, 3].map((i) => Math.max(...boxes.map((box) => box[i])) - [x, y][i - 2])
      const zoom = Math.min(1, (width - 2 * side) / w, (height - top - bottom) / h)
      const camera = `translate(${(width - w * zoom) / 2 - x * zoom}px, ${top + (height - top - bottom - h * zoom) / 2 - y * zoom}px) scale(${zoom})`
      document.documentElement.style.setProperty('--camera', camera)
    }
    new MutationObserver(aim).observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ['data-status', 'data-guide'] })
    addEventListener('resize', () => ((seen = []), aim()))
    aim()
  }

  // ---- The app's clock, and the queue of what is about to happen ----

  // A recorded model wait can take a minute. Here time runs faster while a run plays, so the
  // visitor waits seconds and every duration the app shows is still the recorded one.
  const RealDate = Date
  let since = { real: RealDate.now(), app: RealDate.now(), speed: 1, until: Infinity }
  const now = () => Math.min(since.app + (RealDate.now() - since.real) * since.speed, since.until)
  own(
    'Date',
    new Proxy(RealDate, {
      construct: (target, args, as) => Reflect.construct(target, args.length ? args : [now()], as),
      apply: () => new RealDate(now()).toString(),
      get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
    }),
  )
  const iso = (ms) => new RealDate(ms).toISOString()
  const at = (event) => RealDate.parse(event.timestamp)

  const queue = []
  let timer
  function pace() {
    clearTimeout(timer)
    const start = now()
    const next = queue[0]
    const gap = next ? Math.max(next.at - start, 0) : 0
    const wait = next ? Math.max(gap / next.speed, next.hold) : 0
    since = { real: RealDate.now(), app: start, speed: next && wait ? gap / wait : 1, until: next ? start + gap : Infinity }
    if (next)
      timer = setTimeout(() => {
        since = { real: RealDate.now(), app: start + gap, speed: 1, until: Infinity }
        queue.shift()
        happen(next.run, next.event)
        pace()
      }, wait)
  }

  // Each request for an approval has a number of its own. The app keeps what was typed into it by that number.
  // When a run was recorded, a file from an earlier one could be there, and the review compared the two.
  // Here nothing was written before, and without a comparison the app shows the whole text as a new file.
  const asNew = ({ payload, ...event }) => {
    if (event.type === 'ApprovalRequested') payload = { ...payload, checkpointId: hex(64) }
    return { ...event, payload: payload?.mutation && payload.input?.op === 'write' ? { ...payload, mutation: { ...payload.mutation, diff: undefined } } : payload }
  }

  /** Plays recorded events in a run, the first one at once and the rest as they were, only sooner. */
  function play(run, events, longest) {
    const start = now()
    const from = at(events[0])
    const speed = Math.max(1, (at(events.at(-1)) - from) / longest)
    let when = start
    events.forEach((event, i) => {
      const before = events[i - 1]?.type
      when = Math.max(when, start + at(event) - from) // their order counts, even where two clocks disagreed by a millisecond
      queue.push({
        run,
        speed,
        at: when,
        // A tool takes a millisecond. Long enough to be seen, without adding to its time.
        hold: event.type === 'ToolResult' || event.type === 'ApprovalRequested' ? 450 : event.type === 'WorkerStarted' && before === 'WorkerFinished' ? 200 : 0,
        event: { ...asNew(event), timestamp: iso(when) },
      })
    })
    queue.sort((a, b) => a.at - b.at)
    happen(run, queue.splice(queue.findIndex((item) => item.run === run), 1)[0].event)
    pace()
  }
  function happen(run, event) {
    run.events.push(event)
    run.changed = true
    for (const watcher of run.watchers) watcher.say(event)
    if (!over(run)) return
    for (const watcher of [...run.watchers]) watcher.close()
    const { state } = event.payload
    const workflow = run.audit.workflow.id
    if (state !== 'paused') return tell({ wee: 'event', what: 'finished', workflow, state })
    point('review')
    tell({ wee: 'event', what: 'waiting', workflow, tool: pending(run).payload.tool, round: run.events.filter((e) => e.type === 'ApprovalChangesRequested').length })
  }
  const over = (run) => run.events.at(-1)?.type === 'ExecutionFinished' && !queue.some((item) => item.run === run)
  const drop = (run) => queue.splice(0, queue.length, ...queue.filter((item) => item.run !== run))

  own('WebSocket', function (url) {
    const run = runs.get(decodeURIComponent(/\/api\/executions\/([^/]+)\/events(?:\?|$)/.exec(url)?.[1] ?? ''))
    let open = true
    const watcher = {
      say: (event) => this.onmessage?.({ data: JSON.stringify({ prevHash: '', executionId: run.id, ...event }) }),
      close: () => {
        if (!open) return
        open = false
        run?.watchers.delete(watcher)
        setTimeout(() => this.onclose?.({}))
      },
    }
    this.close = watcher.close
    setTimeout(() => {
      if (!open || !run) return watcher.close()
      this.onopen?.({})
      run.events.forEach(watcher.say)
      if (over(run)) watcher.close()
      else run.watchers.add(watcher)
    })
  })

  // ---- What was recorded ----

  let get = {} // path -> the server's answer
  const runs = new Map() // id -> { id, path, audit, events, summary, watchers, changed }
  const flows = new Map() // id -> { entry, workflow, access, versions }
  const workers = new Map() // "folder worker" -> its versions
  const outputs = new Map() // hash -> an output, as base64
  const hashes = new Map() // a definition, or what an approval covers -> its hash
  let draft // { ask, lines: [ms, line], flow }, what the assistant was asked for once and how it answered

  const base64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
  const inOrder = (_, value) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort()) : value)
  const same = (value) => JSON.stringify(value, inOrder)
  const copy = (value) => JSON.parse(JSON.stringify(value))
  const hex = (size) => Array.from({ length: size }, () => Math.floor(Math.random() * 16).toString(16)).join('')
  const compact = (ms) => iso(ms).replace(/\.\d+Z$/, '').replace(/[-:]/g, '')
  const hashOf = (value) => hashes.get(same(value)) ?? hashes.set(same(value), hex(64)).get(same(value))

  const loaded = realFetch('./fixtures.json').then(async (res) => {
    if (!res.ok) throw new Error(`The recorded runs could not load (${res.status}).`)
    let text = await res.text()
    // Everything happened as far apart as when it was recorded, the last of it a few minutes ago.
    const shift = RealDate.now() - 180_000 - Number(/"last":\s*(\d+)/.exec(text)[1])
    text = text.replace(/"(\d{4}-\d\d-\d\dT[\d:.]+Z)"/g, (_, time) => `"${iso(RealDate.parse(time) + shift)}"`)
    text = text.replace(/\b(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(?=-[0-9a-f]{6}\b)/g, (_, y, mo, d, h, mi, s) => compact(RealDate.UTC(y, mo - 1, d, h, mi, s) + shift))
    const data = JSON.parse(text)
    const unpack = (value) => {
      if (!value || typeof value !== 'object') return value
      if ('=' in value) return unpack(data.shared[value['=']])
      if ('b64' in value) return base64(unpack(value.b64))
      return Array.isArray(value) ? value.map(unpack) : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, unpack(item)]))
    }
    get = unpack(data.get)
    // The visitor watches the run end: a notice about it would only cover the canvas.
    const { notifications } = get['/api/settings']
    get['/api/settings'].notifications = { ...notifications, events: { ...notifications?.events, finished: false, failed: false, cancelled: false } }
    draft = get['POST /api/author']
    localStorage.setItem('wee.assistant-model', JSON.stringify({ provider: draft.ask.provider, model: draft.ask.model }))
    const drafted = draft.lines.at(-1)[1].result.draft.workflow.id
    for (const summary of get['/api/executions']) {
      const audit = get[`/api/executions/${summary.id}`]
      for (const node of Object.values(audit.nodes)) if (node.hash && node.content) outputs.set(node.hash, node.content)
      recorded.push({ audit, path: summary.workflowPath, parts: partsOf(audit.events) })
      if (audit.workflow.id !== drafted) runs.set(summary.id, { id: summary.id, path: summary.workflowPath, audit, events: audit.events, summary, watchers: new Set() })
    }
    for (const { id } of get['/api/workflows']) {
      const { entry, workflow, access } = get[`/api/workflows/${id}`]
      const versions = new Map([[entry.hash, workflow]])
      for (const { hash } of entry.versions) versions.set(hash, get[`/api/workflows/${id}/versions/${hash}`].workflow)
      for (const [hash, version] of versions) hashes.set(same(version), hash)
      const flow = { entry, workflow, access, versions }
      // What the assistant wrote is not in the library until someone saves it.
      if (id === drafted) draft.flow = flow
      else flows.set(id, flow)
    }
    for (const [path, answer] of Object.entries(get)) {
      const [, id, folder] = /^\/api\/workers\/([^?]+)\?dir=(.*)$/.exec(path) ?? []
      if (id) workers.set(`${folder} ${id}`, answer.versions ?? [])
    }
  })

  // ---- A run is told in parts: each ends at its approval, or for good ----

  const recorded = [] // { audit, path, parts }
  function partsOf(events) {
    const parts = [[]]
    for (const event of events) {
      if (parts.at(-1).at(-1)?.type === 'ExecutionFinished') parts.push([])
      parts.at(-1).push(event)
    }
    return parts
  }
  const requests = (events) => events.filter((event) => event.type === 'ApprovalRequested')
  /** What a run waits for, or undefined. */
  const pending = (run) => (run.events.at(-1)?.payload?.state === 'paused' ? requests(run.events).at(-1) : undefined)
  const like = (run) => recorded.filter((take) => same(take.audit.workflow) === same(run.audit.workflow))
  /** Every recorded part that began with this decision about the step that asks. */
  const answers = (run, decision, { nodeId, payload } = pending(run)) =>
    like(run).flatMap(({ parts }) =>
      parts.flatMap((part, i) => {
        const asked = i > 0 && requests(parts[i - 1]).at(-1)
        return asked && part[0].type === decision && part[0].nodeId === nodeId
          ? [{ part, exact: same(asked.payload.input) === same(payload.input), round: part[0].payload.round }]
          : []
      }),
    )
  const flowAt = (path) => [...flows.values()].find(({ entry }) => entry.path === path)
  /** What an approval covers in later runs: the step and its input, whatever text it writes. */
  const standingKey = (nodeId, { tool, mutation, input }) => hashOf([nodeId, tool, mutation.operation, { ...input, [mutation.text]: undefined }])

  /** The recorded run to play for this workflow: the cleanest one with these inputs and this model. */
  function takeFor(workflow, inputs, model) {
    const rank = ({ parts }) =>
      (parts[0].some((e) => e.type === 'Retry') ? 0 : 2) + (parts[1]?.[0].type === 'ApprovalGranted' || parts[0].at(-1).payload.state === 'succeeded' ? 1 : 0)
    return recorded
      .filter(({ audit, parts }) => {
        const usual = Object.fromEntries((workflow.inputs ?? []).map((input) => [input.name, input.default ?? '']))
        return (
          same(audit.workflow) === same(workflow) &&
          ['paused', 'succeeded'].includes(parts[0].at(-1).payload?.state) &&
          !parts[0].some((e) => e.type === 'CacheHit') &&
          same(audit.inputs ?? {}) === same({ ...usual, ...inputs }) &&
          (!model || Object.values(audit.workers ?? {}).every((w) => w.model.provider === model.provider && w.model.model === model.model))
        )
      })
      .sort((a, b) => rank(b) - rank(a))[0]
  }

  async function begin(take, path) {
    const id = `${take.audit.workflow.id}-${compact(now())}-${hex(6)}`
    const run = { id, path, audit: { ...take.audit, executionId: id }, take, events: [], watchers: new Set(), changed: true }
    await follow(run, take.parts[0], FIRST_PART)
    runs.set(id, run)
    point('')
    tell({ wee: 'event', what: 'run', workflow: take.audit.workflow.id })
    return { executionId: id }
  }

  const stems = (text) => new Set((text.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? []).map((word) => word.slice(0, 5)))
  const shorter = /short|brief|half|less|trim|concise|cut |too long/i
  const alike = (a, b) => [...stems(a)].filter((stem) => stems(b).has(stem)).length + (shorter.test(a) && shorter.test(b) ? 3 : 0)
  /** Recorded answers to a change request that fit what the visitor sees now, the closest to the note first. */
  const revisions = (run, note = '') =>
    answers(run, 'ApprovalChangesRequested')
      .filter(({ exact, round }) => exact || (round === 1 && !run.events.some((e) => e.type === 'ApprovalChangesRequested')))
      .sort((a, b) => alike(note, b.part[0].payload.feedback) - alike(note, a.part[0].payload.feedback) || b.exact - a.exact)

  /** What the server knew about a step that asks: which step wrote its text, and answers a note about it. */
  const writer = (run, nodeId) => like(run).flatMap(({ audit }) => get[`/api/executions/${audit.executionId}/approvals`] ?? []).find((a) => a.nodeId === nodeId) ?? {}

  /** Makes a recorded save tell of the text approved now: the same step, another size and fingerprint. */
  async function saveThis(events, input) {
    const output = { bytesWritten: new TextEncoder().encode(input.content).length }
    const text = JSON.stringify(output)
    // Browsers only offer this on https and localhost. Elsewhere the fingerprint is not the real one.
    const digest = await crypto.subtle?.digest('SHA-256', new TextEncoder().encode(text))
    const hash = digest ? Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') : hex(64)
    outputs.set(hash, base64(text))
    for (const { type, payload } of events) {
      if (type === 'ToolCalled') payload.input = input
      if (type === 'ToolResult') payload.output = output
      if (type === 'ArtifactCreated') payload.hash = hash
    }
  }

  /** What follows once the step that asks is approved: as it was recorded, about the text of now. */
  async function approved(run, { nodeId, payload }, edit) {
    const found = answers(run, 'ApprovalGranted', { nodeId, payload }).sort((a, b) => b.exact - a.exact)[0] ?? refuse()
    const [first, ...rest] = copy(found.part)
    const edited = edit !== undefined && { edited: { nodeId: writer(run, nodeId).edit } }
    const input = edited ? { ...payload.input, content: edit } : payload.input
    Object.assign(first.payload, { checkpointId: payload.checkpointId, ...edited })
    if ((edited || !found.exact) && input?.op === 'write') await saveThis(rest.filter((e) => e.nodeId === nodeId), input)
    return [first, ...rest]
  }

  /** These events, going on past the question they end with if an approval of an earlier run answers it. */
  async function unasked(run, events) {
    const asked = requests(events).at(-1)
    const { executionId, approvedAt } = (asked && flowAt(run.path)?.entry.standing?.find(({ key }) => key === standingKey(asked.nodeId, asked.payload))) ?? {}
    // A step whose proposal was sent back asks for the rest of the run, whatever stands.
    if (!executionId || [...run.events, ...events].some((e) => e.type === 'ApprovalChangesRequested' && e.nodeId === asked.nodeId)) return events
    const [given, , ...rest] = await approved(run, asked) // its second event starts the step again, and here the step did not stop
    const waited = at(given) - at(asked)
    const grant = { ...asked, type: 'ApprovalGranted', payload: { ...asked.payload, checkpointId: hex(64), status: 'granted', standing: { executionId, approvedAt } } }
    return unasked(run, [
      ...events.slice(0, -1).map((event) => (event === asked ? grant : event)),
      ...rest.map((event) => ({ ...event, timestamp: iso(at(event) - waited) })),
    ])
  }

  /** Plays a recorded part of a run, and what follows from the approvals that stand. */
  async function follow(run, part, longest) {
    run.part = await unasked(run, part)
    run.from = run.events.length
    play(run, run.part, longest)
  }

  async function decide(run, checkpoint, decision, body) {
    const asked = pending(run)
    if (!asked || asked.payload.checkpointId !== checkpoint) refuse('This step was already decided.', 409)
    const { payload, nodeId } = asked
    const { tool } = payload
    const told = (type, extra) => ({ type, timestamp: iso(now()), nodeId, payload: { checkpointId: checkpoint, tool, ...extra } })
    if (decision === 'approve') {
      const events = await approved(run, asked, body.edit)
      if (body.remember) {
        const { entry } = flowAt(run.path)
        const key = standingKey(nodeId, payload)
        entry.standing = [...(entry.standing ?? []).filter((old) => old.key !== key), { key, nodeId, mutation: payload.mutation, executionId: run.id, approvedAt: iso(now()) }]
      }
      await follow(run, events, LATER_PART)
    } else if (decision === 'reject') {
      const error = `engine: approval rejected: node "${nodeId}" checkpoint ${checkpoint} was rejected`
      const end = [{ type: 'WorkerStarted', nodeId }, { type: 'Failure', nodeId, payload: { error, diagnostic: { code: 'runtime_error', kind: 'engine', message: error, nodeId } } }]
      const rest = [...end, { type: 'ExecutionFinished', payload: { state: 'failed' } }].map((event) => ({ ...event, timestamp: iso(now()) }))
      play(run, [told('ApprovalRejected', { status: 'rejected', ...(body.reason && { reason: body.reason }) }), ...rest], LATER_PART)
    } else {
      if (!body.feedback?.trim()) refuse('Say what should change.', 400)
      const found = revisions(run, body.feedback)[0]
      if (!found) refuse('This demo has no other recorded answer for this step. Approve or reject it here, or install wee to keep asking.')
      const [first, ...rest] = copy(found.part)
      const heard = first.payload.feedback
      const feedback = same(heard.trim()) === same(body.feedback.trim()) ? heard : `${body.feedback.trim()}\n\n(Demo: the answer below was recorded for the note "${heard}")`
      const round = run.events.filter((e) => e.type === 'ApprovalChangesRequested').length + 1
      Object.assign(first.payload, { checkpointId: checkpoint, feedback, round })
      await follow(run, [first, ...rest], LATER_PART)
    }
    point('')
    tell({ wee: 'event', what: decision, workflow: run.audit.workflow.id })
  }

  function cancel(run) {
    if (over(run)) refuse('execution is not running', 409)
    drop(run)
    const working = new Set()
    for (const { type, nodeId } of run.events) {
      if (type === 'WorkerStarted') working.add(nodeId)
      if (type === 'WorkerFinished' || type === 'Failure') working.delete(nodeId)
    }
    const stops = [...working].map((nodeId) => ({ type: 'Failure', nodeId, payload: { error: `node "${nodeId}": context canceled` } }))
    const end = [{ type: 'Cancelled' }, ...stops, { type: 'ExecutionFinished', payload: { state: 'cancelled' } }]
    play(run, end.map((event) => ({ ...event, timestamp: iso(now()) })), LATER_PART)
  }

  /** Goes on with a cancelled run: what had not finished starts again. */
  function resume(run) {
    // A rejection stands: as in the engine, the step fails again at once.
    if (run.events.some((e) => e.type === 'ApprovalRejected')) return play(run, run.events.slice(-3), LATER_PART)
    if (!run.part || stateOf(run.events) !== 'cancelled') refuse()
    const done = new Set(run.events.slice(run.from).filter((e) => e.type === 'WorkerFinished').map((e) => e.nodeId))
    // A part starts with the run or with a decision, and neither comes again.
    return follow(run, run.part.filter((e, i) => !done.has(e.nodeId) && (i > 0 || e.type === 'WorkerStarted')), FIRST_PART)
  }

  // ---- The answers the server works out from a run's events (core/server, core/replay) ----

  function auditOf(run) {
    const nodes = {}
    const ended = run.events.some((e) => e.type === 'ExecutionFinished')
    for (const { type, nodeId, payload: p = {} } of run.events) {
      if (!nodeId) continue
      const node = (nodes[nodeId] ??= { state: '' })
      if (type === 'ArtifactCreated') Object.assign(node, { hash: p.hash, type: p.type, content: outputs.get(p.hash) })
      if (type !== 'WorkerFinished' && type !== 'Failure') continue
      node.state = type === 'Failure' ? 'failed' : 'succeeded'
      if (type === 'Failure' && p.error) node.error = p.error
      for (const amount of ['costUsd', 'tokens']) if (p[amount]) node[amount] = (node[amount] ?? 0) + p[amount]
    }
    for (const { id } of run.audit.workflow.nodes) nodes[id] ??= { state: ended ? 'skipped' : 'pending' }
    const sum = (amount) => Object.values(nodes).reduce((total, node) => total + (node[amount] ?? 0), 0)
    const events = run.events.map((event) => ({ prevHash: '', executionId: run.id, ...event }))
    return { ...run.audit, nodes, events, spentCostUsd: sum('costUsd'), spentTokens: sum('tokens'), state: stateOf(run.events) }
  }
  const stateOf = (events) => (events.at(-1)?.type === 'ExecutionFinished' ? events.at(-1).payload.state : 'running')

  function summaryOf(run) {
    const spent = { ai: 0, tool: 0, wait: 0 }
    const kinds = { WorkerStarted: 'ai', ToolCalled: 'tool', ApprovalRequested: 'wait' }
    const doing = new Map() // step -> what it is doing
    const cost = {}
    let last, failure
    for (const event of run.events) {
      const active = [...doing.values()]
      const kind = ['ai', 'tool', 'wait'].find((k) => active.includes(k))
      if (kind) spent[kind] += Math.max(at(event) - at(last), 0)
      last = event
      const { type, nodeId, payload: p = {} } = event
      if (kinds[type]) doing.set(nodeId, kinds[type])
      if (/^(WorkerFinished|Failure|Approval(Granted|Rejected|ChangesRequested))$/.test(type)) doing.delete(nodeId)
      if (type === 'ExecutionFinished') for (const [id, k] of doing) if (k !== 'wait') doing.delete(id)
      if (type === 'BudgetExceeded') failure = { reason: 'Budget limit reached' }
      if (type === 'ApprovalRejected') failure = { step: nodeId, reason: 'Change rejected in review' }
      if (p.costUsd) cost[nodeId] = (cost[nodeId] ?? 0) + p.costUsd
    }
    const { spentCostUsd, spentTokens, state, workflow } = auditOf(run)
    return {
      id: run.id,
      workflow: workflow.id,
      workflowPath: run.path,
      startedAt: run.events[0].timestamp,
      version: workflow.version,
      state,
      spentCostUsd,
      spentTokens,
      durationMs: state === 'running' ? 0 : at(last) - at(run.events[0]),
      aiMs: spent.ai,
      toolMs: spent.tool,
      waitMs: spent.wait,
      ...(Object.keys(cost).length && { stepCostUsd: cost }),
      ...(state === 'failed' && { failureReason: failure?.reason ?? 'Other error', ...(failure?.step && { failedStep: failure.step }) }),
    }
  }

  function approvalsOf(run) {
    const rounds = run.events.filter((e) => e.type === 'ApprovalChangesRequested').length
    const status = { ApprovalGranted: 'granted', ApprovalRejected: 'rejected', ApprovalChangesRequested: 'changes-requested' }
    return requests(run.events).map(({ nodeId, payload, payload: { checkpointId, tool, mutation, input } }) => ({
      checkpointId,
      nodeId,
      tool,
      mutation,
      input,
      revise: writer(run, nodeId).revise,
      edit: writer(run, nodeId).edit,
      standingKey: flowAt(run.path) && standingKey(nodeId, payload),
      roundsLeft: Math.max(0, 3 - rounds),
      status: status[run.events.find((e) => status[e.type] && e.payload.checkpointId === checkpointId)?.type] ?? 'pending',
    }))
  }

  // ---- The API ----

  class Refusal extends Error {}
  const refuse = (message = KIND, status = 501) => {
    throw Object.assign(new Refusal(message), { status })
  }
  const find = (map, id, what) => map.get(id) ?? refuse(`unknown ${what}`, 404)
  const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workflow'
  const listed = ({ versions, ...entry }) => entry
  function save(flow, workflow) {
    const { entry } = flow
    const hash = hashOf(workflow)
    flow.workflow = workflow
    flow.versions.set(hash, workflow)
    if (entry.hash !== hash) entry.versions.push({ hash, version: workflow.version, savedAt: iso(now()) })
    Object.assign(entry, { hash, version: workflow.version, workflowId: workflow.id, updatedAt: iso(now()) })
    return entry
  }
  function create(name, workflow, access) {
    let id = slug(name)
    for (let n = 2; flows.has(id); n++) id = `${slug(name)}-${n}`
    const flow = {
      entry: { id, name, path: `workflows/${id}/workflow.yaml`, createdAt: iso(now()), versions: [] },
      access: access ?? { workspaceRoot: '~/wee', configFile: `~/wee/workflows/${id}/wee.yaml`, commands: [], hosts: [], timeoutMs: 30000 },
      versions: new Map(),
    }
    save(flow, workflow)
    flows.set(id, flow)
    return flow.entry
  }
  const quoted = (word) => (/^[\w@%+=:,./~-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`)

  const routes = {
    'GET /api/executions': () => [...runs.values()].map((run) => (run.changed ? summaryOf(run) : run.summary)).sort((a, b) => (a.id.slice(-22) < b.id.slice(-22) ? 1 : -1)),
    'GET /api/executions/:id': ({ id }) => {
      const run = find(runs, id, 'execution')
      return run.changed ? auditOf(run) : { ...run.audit, events: run.events.map((event) => ({ prevHash: '', executionId: id, ...event })) }
    },
    'GET /api/executions/:id/approvals': ({ id }) => approvalsOf(find(runs, id, 'execution')),
    'GET /api/executions/:id/command': ({ id }) => get[`/api/executions/${find(runs, id, 'execution').take?.audit.executionId ?? id}/command`] ?? refuse(),
    'POST /api/executions/:id/cancel': ({ id }) => cancel(find(runs, id, 'execution')),
    'POST /api/executions/:id/resume': async ({ id }) => (await resume(find(runs, id, 'execution')), { executionId: id }),
    'POST /api/executions/:id/retry': async ({ id }, body) => (body?.from ? refuse() : (await resume(find(runs, id, 'execution')), { executionId: id })),
    'POST /api/executions/:id/reexecute': ({ id }) => {
      const run = find(runs, id, 'execution')
      return begin(takeFor(run.audit.workflow, run.audit.inputs) ?? refuse(), run.path)
    },
    'POST /api/executions/:id/approvals/:checkpoint/:decision': async ({ id, checkpoint, decision }, body) => {
      const run = find(runs, id, 'execution')
      await decide(run, checkpoint, decision, body ?? {})
      return approvalsOf(run).find((approval) => approval.checkpointId === checkpoint)
    },
    'POST /api/run': (_, { workflow: path, inputs, model }) => {
      const flow = flowAt(path) ?? refuse()
      return begin(takeFor(flow.workflow, inputs, model) ?? refuse(), path)
    },
    'POST /api/run/command': (_, { workflow: path, inputs = {}, model }) => {
      const flow = flowAt(path) ?? refuse()
      const given = Object.entries(inputs).sort().flatMap(([name, value]) => ['--input', `${name}=${value}`])
      const limit = flow.workflow.budget?.maxCostUsd
      const words = ['wee', 'run', `~/wee/${path}`, '--workspace', '~/wee', ...given, ...(model ? ['--model', `${model.provider}:${model.model}`] : []), ...(limit ? ['--budget', String(limit)] : [])]
      return { command: words.map(quoted).join(' ') }
    },
    'POST /api/author': (_, { description, libraryId }, __, signal) => {
      if (libraryId) refuse()
      if ([...stems(description)].join() !== [...stems(draft.ask.description)].join()) refuse(`This demo has one recorded draft, for “${draft.ask.description}” Install wee to ask for your own.`)
      const lines = draft.lines.map(([ms, line]) => ({ timestamp: iso(ms), line }))
      return new Response(
        new ReadableStream({
          start(out) {
            const say = ({ line }) => {
              out.enqueue(new TextEncoder().encode(`${JSON.stringify(line)}\n`))
              if (line.result) out.close()
            }
            const asked = { events: [], watchers: new Set([{ say }]) }
            signal?.addEventListener('abort', () => {
              if (!queue.some(({ run }) => run === asked)) return
              drop(asked)
              pace()
              out.error(signal.reason)
            })
            play(asked, lines, DRAFT)
          },
        }),
        { headers: { 'Content-Type': 'application/x-ndjson' } },
      )
    },
    'POST /api/author/accept': (_, { draft: { workflow, workers: written }, libraryId }) => {
      if (libraryId) refuse()
      const entry = Object.assign(create(workflow.id, workflow, draft.flow.access), { runSetup: draft.flow.entry.runSetup })
      for (const worker of written) workers.set(`${entry.path.replace(/\/[^/]*$/, '')} ${worker.id}`, [worker])
      return entry
    },
    // The assistant keeps its conversations in the project. Here there is none, and they last until the page is reloaded.
    'GET /api/assistant/:kind': () => [],
    'PUT /api/assistant/:kind/:id': () => ({ rev: hex(8) }),
    'DELETE /api/assistant/:kind/:id': () => undefined,
    'GET /api/executions/:id/progress': ({ id }) => {
      const state = stateOf(find(runs, id, 'execution').events)
      return { state, running: state === 'running' }
    },
    'POST /api/cache/clear': () => ({ removed: 0 }),
    'PUT /api/settings': (_, body) => (get['/api/settings'] = body),
    'GET /api/secrets': (_, __, url) => Object.fromEntries((url.searchParams.get('names') ?? '').split(',').filter(Boolean).map((name) => [name, false])),
    // The app keeps Settings open while a typed key is not saved. Here it never is, so it does not stay in the page either.
    'POST /api/secrets': () => {
      setTimeout(() => document.querySelectorAll('input[type=password]').forEach((field) => type(field, '')))
      refuse()
    },
    'GET /api/workflows': () => [...flows.values()].map(({ entry }) => listed(entry)).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    'POST /api/workflows': (_, { name, workflow }) => create(name, workflow),
    'GET /api/workflows/:id': ({ id }) => {
      const { entry, workflow, access } = find(flows, id, 'workflow')
      return { entry, workflow, access }
    },
    'PUT /api/workflows/:id': ({ id }, { name, workflow, expectedHash }) => {
      const flow = find(flows, id, 'workflow')
      if (expectedHash && expectedHash !== flow.entry.hash) refuse('This workflow changed since you opened it. Open it again.', 409)
      if (name) flow.entry.name = name
      return save(flow, workflow)
    },
    'DELETE /api/workflows/:id': ({ id }) => void flows.delete(id),
    'DELETE /api/workflows/:id/standing/:key': ({ id, key }) => {
      const { entry } = find(flows, id, 'workflow')
      entry.standing = entry.standing?.filter((approval) => approval.key !== key)
      return entry
    },
    'POST /api/workflows/:id/rename': ({ id }, { name }) => Object.assign(find(flows, id, 'workflow').entry, { name }),
    'PUT /api/workflows/:id/run-setup': ({ id }, { model, inputs }) => {
      const { entry } = find(flows, id, 'workflow')
      return Object.assign(entry, { runSetup: { ...entry.runSetup, model, ...(inputs && { inputs }) } })
    },
    'POST /api/workflows/:id/duplicate': ({ id }, body) => {
      const { entry, workflow, access } = find(flows, id, 'workflow')
      const made = create(body?.name ?? `${entry.name} copy`, workflow, access)
      const folder = (path) => path.replace(/\/[^/]*$/, '')
      for (const [key, versions] of workers) if (key.startsWith(`${folder(entry.path)} `)) workers.set(key.replace(folder(entry.path), folder(made.path)), [...versions])
      return made
    },
    'GET /api/workflows/:id/versions/:hash': ({ id, hash }) => ({ workflow: find(find(flows, id, 'workflow').versions, hash, 'version') }),
    'GET /api/workers/:id': ({ id }, _, url) => ({ versions: workers.get(`${url.searchParams.get('dir') ?? ''} ${id}`) ?? null }),
    'POST /api/workers': (_, { worker, dir }) => {
      const key = `${dir} ${worker.id}`
      const kept = workers.get(key) ?? []
      const equal = kept.find((version) => same({ ...version, version: '' }) === same({ ...worker, version: '' }))
      if (equal) return { worker: equal }
      const patches = kept.map(({ version }) => version.split('.').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
      const [major, minor, patch] = patches.at(-1) ?? [1, 0, -1]
      const saved = { ...worker, version: `${major}.${minor}.${patch + 1}` }
      workers.set(key, [...kept, saved])
      return { worker: saved }
    },
    'PUT /api/evals/reports/:id/annotations': ({ id }, annotation) => {
      const report = get[`/api/evals/reports/${id}`] ?? refuse()
      const others = (report.annotations ?? []).filter((a) => a.executionId !== annotation.executionId || a.node !== annotation.node)
      return (report.annotations = [...others, annotation])
    },
  }
  const patterns = Object.entries(routes).map(([route, answer]) => {
    const [method, path] = route.split(' ')
    return { method, pattern: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), answer }
  })

  own('fetch', async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href)
    if (url.origin !== here) throw new TypeError(KIND) // nothing leaves this page
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init)
    await loaded
    const method = init.method ?? 'GET'
    try {
      const body = init.body ? JSON.parse(init.body) : undefined
      const route = patterns.find((r) => r.method === method && r.pattern.test(url.pathname))
      const names = Object.fromEntries(Object.entries(route?.pattern.exec(url.pathname).groups ?? {}).map(([k, v]) => [k, decodeURIComponent(v)]))
      const answer = route ? await route.answer(names, body, url, init.signal) : method === 'GET' ? (get[decodeURIComponent(url.pathname)] ?? refuse()) : refuse()
      if (answer instanceof Response) return answer
      return new Response(answer === undefined ? null : JSON.stringify(answer), { status: answer === undefined ? 204 : 200, headers: { 'Content-Type': 'application/json' } })
    } catch (error) {
      if (!(error instanceof Refusal)) console.error(error)
      return new Response(error.message, { status: error.status ?? 500, headers: { 'Content-Type': 'text/plain' } })
    }
  })

  // ---- The app, and the page around it ----

  let app
  let ready = false
  async function open(id) {
    if (!flows.has(id)) return
    if (document.querySelector('.app-shell')) {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { altKey: true, code: 'Digit1' })) // the Editor's own shortcut
      app.leavePage()
    }
    await app.openLibraryDocument(here, id)
    whole()
  }

  /** The app opens a tall workflow at a size to read, with its last steps under the edge. In this lower window its own
   *  "Show every step" brings them in. */
  function whole() {
    requestAnimationFrame(() => {
      const steps = [...document.querySelectorAll('.react-flow__node')]
      if (!steps.length || getComputedStyle(steps[0]).visibility !== 'visible') return whole()
      const tools = document.querySelector('[aria-label="Show every step"]')
      if (framed && steps.some((step) => step.getBoundingClientRect().bottom > tools.getBoundingClientRect().top)) tools.click()
    })
  }

  window.weeDemo = {
    /** Called by the app before it draws anything: opens the workflow the page asked for. */
    async start(given) {
      app = given
      try {
        await loaded
        const oldest = [...flows.values()].sort((a, b) => (a.entry.createdAt < b.entry.createdAt ? -1 : 1))[0]
        const wanted = (query.get('open') ?? '').split(',').filter((id) => flows.has(id))
        if (!wanted.length) wanted.push(oldest?.entry.id)
        for (const id of [...wanted, wanted[0]]) await open(id) // a tab for each, and the first one on top
      } catch (error) {
        return console.error(error) // the app then opens without a workflow and says what it could not load
      }
      const drawn = () => {
        const first = document.querySelector('.react-flow__node')
        if (!first || getComputedStyle(first).visibility !== 'visible') return requestAnimationFrame(drawn)
        ready = true
        soften()
        point('run')
        film()
        tell({ wee: 'ready' })
      }
      requestAnimationFrame(drawn)
    },
    /** For walk.mjs: what this file works out for a recorded run, to compare with what the server said. */
    derive: (id) => ({ audit: auditOf(runs.get(id)), summary: summaryOf(runs.get(id)), approvals: approvalsOf(runs.get(id)) }),
  }

  // A dialog is as high as the app, so the page brings the whole app into view.
  for (const name of ['showModal', 'close']) {
    const own = HTMLDialogElement.prototype[name]
    HTMLDialogElement.prototype[name] = function (...given) {
      own.apply(this, given)
      tell({ wee: 'dialog', open: !!document.querySelector('dialog[open]') })
    }
  }

  // Whoever does something in the app has it to themselves: the page starts nothing on its own any more.
  for (const what of ['pointerdown', 'keydown']) addEventListener(what, (event) => event.isTrusted && tell({ wee: 'taken' }), true)

  /** Marks the button the guide of the page talks about. */
  const point = (at) => query.has('guide') && (document.documentElement.dataset.guide = at)

  // The page can press the app's own buttons.
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  const presses = {
    async run() {
      document.querySelector('.workflow-actions .btn-primary').click()
      await wait(900) // long enough to see what the run is asked for
      document.querySelector('dialog[open] .btn-primary, [role=dialog] .btn-primary').click()
    },
    /** Opens what this step made, or else the file the run on screen saved, or what its last step wrote. */
    async read({ step }) {
      const { events } = runs.get(app.useLive.getState().activeTabId)
      const nodeId = step ?? (requests(events).at(-1) ?? events.findLast((event) => event.type === 'ArtifactCreated')).nodeId
      document.querySelector(`.react-flow__node[data-id="${nodeId}"] [aria-label="Open output"]`).click()
    },
  }

  window.addEventListener('message', ({ data, source, origin }) => {
    if (source !== window.parent || origin !== here || !data) return
    if (data.wee === 'hello' && ready) tell({ wee: 'ready' }) // the page was slower than the app
    if (data.wee === 'open') void loaded.then(() => open(data.id)).then(() => point('run'))
    if (data.wee === 'press' && Object.hasOwn(presses, data.what)) presses[data.what](data).catch(console.error)
  })

  /** Whether a list under the wheel still has a way to go. */
  function goes(at, by) {
    for (let box = at; box; box = box.parentElement) {
      const { scrollTop, scrollHeight, clientHeight } = box
      if (/auto|scroll/.test(getComputedStyle(box).overflowY) && (by < 0 ? scrollTop > 0 : scrollTop + clientHeight < scrollHeight - 1)) return true
    }
    return false
  }
  // The canvas zooms with the wheel, which would hold whoever scrolls past the demo. Here the wheel moves the page, also
  // after a click in the app. A pinch, or the wheel with Command or Control, still zooms.
  // shortcut: only the wheel, a finger that starts on the canvas still moves the canvas; change it if phones get stuck there
  window.addEventListener(
    'wheel',
    (event) => {
      if (!framed || event.ctrlKey || event.metaKey || !(event.target instanceof Element)) return
      const canvas = event.target.closest('.react-flow')
      if (canvas) event.stopPropagation()
      // Safari gives the page nothing once something listens for the wheel, so there the page is moved from here.
      if (!('GestureEvent' in window) || (!canvas && goes(event.target, event.deltaY))) return
      event.preventDefault()
      parent.scrollBy({ top: event.deltaY, behavior: 'instant' })
    },
    { capture: true, passive: false },
  )

  // Downloads that come from the server as a file.
  document.addEventListener(
    'click',
    (event) => {
      const link = event.target instanceof Element && event.target.closest('a[href]')
      if (!link || !new URL(link.href).pathname.startsWith('/api/')) return
      event.preventDefault()
      app.useLive.setState({ error: KIND })
    },
    true,
  )

  /** Fills in a field as if someone typed it. */
  function type(field, text) {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }

  // The note of a change request starts with one that was recorded, so what comes back answers it.
  let filled
  new MutationObserver(() => {
    const field = document.querySelector('.review-panel-form textarea[required]')
    if (!field || field === filled) return
    filled = field
    const run = runs.get(app.useLive.getState().activeTabId)
    const found = run && pending(run) && revisions(run)[0]
    if (!found || field.value) return
    type(field, found.part[0].payload.feedback)
    field.select()
  }).observe(document.documentElement, { childList: true, subtree: true })
})()
