/** What each of the two files is for. */
export const files = {
  'wee.yaml': 'What its steps can use',
  'workflow.yaml': 'Its steps and its limits',
}

type Attempt = {
  decide: string
  file: keyof typeof files
  /** The number of the first of these lines. The last one is the rule. */
  from: number
  lines: string
  tool: 'files' | 'terminal' | 'http' | 'ai'
  tries: string
  target: string
  end: 'Refused' | 'Waits for you' | 'Stopped'
  says: string
}

/** Five things you decide: the lines that say it, a try to go past them on wee itself, and what it said
 *  (runs/attempts.txt). */
export const attempts: Attempt[] = [
  {
    decide: 'Which folder it opens',
    file: 'wee.yaml',
    from: 1,
    lines: `# The one folder a step can open.
workspaceRoot: shop`,
    tool: 'files',
    tries: 'A step tries to read',
    target: '../../.ssh/id_ed25519',
    end: 'Refused',
    says: 'path "../../.ssh/id_ed25519" escapes the workspace root',
  },
  {
    decide: 'Which commands it runs',
    file: 'wee.yaml',
    from: 4,
    lines: `# The commands it can run.
terminal:
  allow: [git, npm]`,
    tool: 'terminal',
    tries: 'A step tries to run',
    target: 'rm -rf src',
    end: 'Refused',
    says: 'command "rm" is not on the workflow allowlist',
  },
  {
    decide: 'Which sites it reaches',
    file: 'wee.yaml',
    from: 8,
    lines: `# The sites it can reach.
http:
  allow: [api.github.com]`,
    tool: 'http',
    tries: 'A step tries to send a file to',
    target: 'paste.example.com',
    end: 'Refused',
    says: 'host "paste.example.com" is not on the workflow domain allowlist',
  },
  {
    decide: 'What it changes',
    file: 'workflow.yaml',
    from: 38,
    lines: `    tool:
      toolName: filesystem
      input: { op: write, path: pull-request-review.md, content: "\${write-review.review}" }`,
    tool: 'files',
    tries: 'A step is about to write',
    target: 'pull-request-review.md',
    end: 'Waits for you',
    says: 'node "save-review" requires approval for filesystem.write',
  },
  {
    decide: 'When it stops',
    file: 'workflow.yaml',
    from: 65,
    lines: `budget:
  maxCostUsd: 0.05
  maxTokens: 3000`,
    tool: 'ai',
    tries: 'A step ends, and the run has used',
    target: '3614 tokens',
    end: 'Stopped',
    says: 'execution exceeded its configured tokens budget',
  },
]
