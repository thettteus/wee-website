import { readFileSync } from 'node:fs'

const read = (path: string) => readFileSync(`content/workflows/${path}`, 'utf8')

/** The commits of four releases: the text that the globe is made of. */
export const commits = ['2.4', '2.5', '2.6', '2.7']
  .flatMap((version) => read(`release-notes/commits-${version}.txt`).split('\n').filter(Boolean))
  .join('  ')

export interface Flow {
  steps: { name: string; kind: 'files' | 'terminal' | 'ai'; column: number; row: number }[]
  /** Which step leads to which. */
  wires: [number, number][]
}

/** The shape of a workflow, out of its own file. */
function shape(id: string): Flow {
  const file = read(`${id}/workflow.yaml`)
  const [nodes, edges] = file.split('\nnodes:')[1].split('\nedges:')
  const found = nodes.split(/\n {2}- id: /).slice(1)
  const names = found.map((node) => node.split('\n')[0].trim())
  const links = [...edges.matchAll(/from: ([\w-]+),?\s+to: ([\w-]+)/g)].map(([, from, to]) => [names.indexOf(from), names.indexOf(to)] as [number, number])
  // A step comes after all that it waits for.
  const column = (step: number): number => Math.max(-1, ...links.filter(([, to]) => to === step).map(([from]) => column(from))) + 1
  const columns = names.map((_, i) => column(i))
  // In its column a step stands beside those that it leads to, as on the app's canvas.
  const place = (step: number) => {
    const next = links.flatMap(([from, to]) => (from === step && columns[to] === columns[step] + 1 ? [to] : []))
    return next.length ? next.reduce((sum, to) => sum + to) / next.length : step
  }
  return {
    steps: found.map((node, i) => {
      const beside = columns.flatMap((at, j) => (at === columns[i] ? [j] : [])).sort((a, b) => place(a) - place(b))
      return {
        name: names[i].replace(/(^|-)\w/g, (first) => first.replace('-', ' ').toUpperCase()),
        kind: node.includes('worker:') ? 'ai' : node.includes('terminal') ? 'terminal' : 'files',
        column: columns[i],
        row: beside.indexOf(i) - (beside.length - 1) / 2,
      }
    }),
    // The picture leaves out the wires that go past a step.
    wires: links.filter(([from, to]) => columns[to] - columns[from] === 1),
  }
}

/** The first four workflows of this page. */
export const flows = ['pull-request', 'bug-report', 'release-notes', 'contract-review'].map(shape)
