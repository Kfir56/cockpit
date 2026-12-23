// Which warnings a tool call deserves. A command is split into its parts and
// each part is judged by the program it runs, so text that only mentions a
// risky command (a commit message, a grep) stays quiet.

const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit'])

type Part = string[]

/** Cuts heredoc bodies out: they are text for a program, not commands. */
function dropHeredocs(cmd: string): string {
  const out: string[] = []
  const ends: string[] = []
  for (const line of cmd.split(/\r?\n/)) {
    if (ends.length) {
      if (line.trim() === ends[0]) ends.shift()
      continue
    }
    for (const m of line.matchAll(/(?<!<)<<-?\s*(['"]?)(\w+)\1/g)) ends.push(m[2]!)
    out.push(line)
  }
  return out.join('\n')
}

/** Splits a command into parts of words. Quoted text stays one word; $(...) in it is judged as its own command. */
export function parse(cmd: string): { parts: Part[]; nested: string[]; piped: Set<number> } {
  const parts: Part[] = []
  const nested: string[] = []
  // Indexes of the parts that read the part before them through a pipe.
  const piped = new Set<number>()
  let part: Part = []
  let word: string | undefined
  const endWord = () => {
    if (word !== undefined) part.push(word)
    word = undefined
  }
  const endPart = () => {
    endWord()
    if (part.length) parts.push(part)
    part = []
  }
  /** Reads the $(...) that opens at i; returns the index of its closing bracket. */
  const sub = (i: number) => {
    let depth = 0
    let j = i + 1
    for (; j < cmd.length; j++) {
      if (cmd[j] === '(') depth += 1
      else if (cmd[j] === ')' && --depth === 0) break
    }
    nested.push(cmd.slice(i + 2, j))
    return j
  }
  let quote = ''
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i]!
    if (quote) {
      if (c === quote) quote = ''
      else if (quote === '"' && c === '$' && cmd[i + 1] === '(') i = sub(i)
      else word = (word ?? '') + c
    } else if (c === '"' || c === "'") {
      quote = c
      word ??= ''
    } else if (c === '\\' && cmd[i + 1] === '\n') {
      endWord()
      i += 1
    } else if (c === '$' && cmd[i + 1] === '(') {
      word ??= ''
      i = sub(i)
    } else if (c === '#' && word === undefined) {
      while (i + 1 < cmd.length && cmd[i + 1] !== '\n') i += 1
    } else if (';|&()\n`'.includes(c)) {
      endPart()
      if (c === '|' && cmd[i - 1] !== '|' && cmd[i + 1] !== '|') piped.add(parts.length)
    }
    else if (/\s/.test(c)) endWord()
    else word = (word ?? '') + c
  }
  endPart()
  return { parts, nested, piped }
}

export const nameOf = (word: string) => (word.split(/[\\/]/).pop() ?? word).replace(/\.(exe|cmd)$/i, '').toLowerCase()

/** Words that run the command after them. */
const WRAPPERS = new Set(['sudo', 'env', 'time', 'nohup', 'nice', 'command', 'exec', 'xargs', 'npx', 'pnpx', 'bunx', 'then', 'do', 'else', 'if', 'while', '!', '{'])
/** Wrapper options that take a value, so the value is not read as the program. */
const VALUE_FLAGS = new Set(['-u', '-g', '-n', '-I', '-P', '-L', '-p'])

export function unwrap(words: Part): Part {
  let i = 0
  let isWrapped = false
  while (i < words.length) {
    const w = words[i]!
    if (/^\w+=/.test(w)) i += 1
    else if (WRAPPERS.has(nameOf(w))) {
      isWrapped = true
      i += 1
    } else if (isWrapped && w.startsWith('-')) i += VALUE_FLAGS.has(w) ? 2 : 1
    else break
  }
  return words.slice(i)
}

const SQL_TOOLS = new Set(['psql', 'mysql', 'mariadb', 'sqlite3', 'sqlcmd'])
const DROPS = /\bdrop\s+(table|database|schema)\b|\btruncate\s+table\b/i

/** Whether git is told to skip the checks (hooks) that run before a commit, push or merge. For push, -n is only a dry run. */
function skipsChecks(args: Part): boolean {
  const at = args.findIndex(a => /^(commit|push|merge|am|rebase|cherry-pick)$/.test(a))
  if (at < 0) return false
  const rest = args.slice(at + 1)
  // In a bundle such as -anm the letters before a value count; in -mnew the rest is the message.
  return rest.includes('--no-verify') || (args[at] === 'commit' && rest.some(a => /^-[aeipqsvz]*n/.test(a)))
}

/** Whether a short flag letter is set, alone or in a bundle: -r, -rf. */
const hasFlag = (args: Part, letter: RegExp, ...long: string[]) =>
  args.some(a => (/^-[a-z]+$/i.test(a) && letter.test(a)) || long.includes(a))

function gitRisk(args: Part): string | undefined {
  // Options before the verb: git -C app -c a=b push.
  let i = 0
  while (args[i]?.startsWith('-')) i += args[i] === '-C' || args[i] === '-c' ? 2 : 1
  const verb = args[i]
  const rest = args.slice(i + 1)
  switch (verb) {
    case 'push':
      return hasFlag(rest, /f/) || rest.some(a => a.startsWith('--force') || /^\+./.test(a)) ? 'force push' : 'git push'
    case 'reset':
      return rest.includes('--hard') ? 'git reset --hard' : undefined
    case 'clean':
      return hasFlag(rest, /f/, '--force') && !hasFlag(rest, /n/, '--dry-run') ? 'discards changes' : undefined
    case 'checkout':
      return rest.includes('--') || rest.includes('.') || hasFlag(rest, /f/, '--force') ? 'discards changes' : undefined
    case 'switch':
      return hasFlag(rest, /f/, '--force', '--discard-changes') ? 'discards changes' : undefined
    case 'stash':
      return rest[0] === 'drop' || rest[0] === 'clear' ? 'discards changes' : undefined
    case 'worktree':
      // Without the flag, git itself refuses while the worktree holds unsaved work.
      return rest[0] === 'remove' && hasFlag(rest, /f/, '--force') ? 'discards changes' : undefined
    case 'restore':
      return hasFlag(rest, /S/, '--staged') && !hasFlag(rest, /W/, '--worktree') ? undefined : 'discards changes'
  }
  return undefined
}

function cloudRisk(name: string, args: Part): string | undefined {
  const verbs = args.filter(a => !a.startsWith('-'))
  if (args.some(a => a.startsWith('--dry-run') && a !== '--dry-run=none') || args.includes('--help')) return undefined
  const gone = 'deletes cloud resources'
  switch (name) {
    case 'terraform':
    case 'tofu':
      if (verbs[0] === 'destroy' || (verbs[0] === 'apply' && args.some(a => /^--?destroy$/.test(a)))) return gone
      return verbs[0] === 'apply' ? 'deploy' : undefined
    case 'az':
      if (verbs.includes('delete') || verbs.includes('purge')) return gone
      return verbs[0] === 'webapp' && (verbs[1] === 'up' || verbs[1] === 'deploy') ? 'deploy' : undefined
    case 'aws':
      if (verbs[0] === 's3') return (verbs[1] === 'rm' && args.includes('--recursive')) || verbs[1] === 'rb' ? gone : undefined
      return /^(delete|terminate)-/.test(verbs[1] ?? '') ? gone : undefined
    case 'gcloud':
      return verbs.includes('delete') ? gone : undefined
    case 'kubectl':
      return verbs.includes('delete') ? gone : undefined
    case 'func':
      return verbs[0] === 'azure' && verbs.includes('publish') ? 'deploy' : undefined
    case 'vercel':
      return verbs[0] === 'deploy' || args.includes('--prod') ? 'deploy' : undefined
    case 'netlify':
    case 'firebase':
    case 'fly':
    case 'flyctl':
      return verbs[0] === 'deploy' ? 'deploy' : undefined
  }
  return undefined
}

const DOWNLOADERS = new Set(['curl', 'wget', 'iwr', 'irm', 'invoke-webrequest', 'invoke-restmethod'])
const isDownload = (part?: Part) => !!part && DOWNLOADERS.has(nameOf(unwrap(part)[0] ?? ''))

/** Whether part i runs text that came straight from the web: curl … | bash, bash -c "$(curl …)", bash <(curl …), irm … | iex. */
function runsDownload(parts: Part[], piped: Set<number>, nested: string[], i: number): boolean {
  const [program = '', ...args] = unwrap(parts[i]!)
  const name = nameOf(program)
  const isEval = /^(iex|invoke-expression|eval)$/.test(name)
  const isShell = /^((ba|z|da)?sh|powershell|pwsh)$/.test(name)
  if (!isEval && !isShell && !/^(python3?|node|perl|ruby)$/.test(name)) return false
  const isInline = isEval || (isShell && args.some(a => /^-\w*c$|^-command$/i.test(a)))
  if (isInline && nested.some(n => isDownload(parse(n).parts[0]))) return true
  if ((isEval || args[args.length - 1] === '<') && isDownload(parts[i + 1])) return true
  // Reads its program from the pipe: no script file named, only options (or, for python and the like, nothing or -).
  const readsPipe = isEval || (isShell ? !isInline && (!args.length || args[0]!.startsWith('-')) : !args.length || args[0] === '-')
  if (!readsPipe) return false
  for (let at = i; piped.has(at); at--) if (isDownload(parts[at - 1])) return true
  return false
}

function commandRisks(cmd: string, depth = 0): string[] {
  if (depth > 4) return []
  const found: (string | undefined)[] = []
  const { parts, nested, piped } = parse(dropHeredocs(cmd))
  for (const [i, raw] of parts.entries()) {
    if (runsDownload(parts, piped, nested, i)) found.push('runs a downloaded script')
    const [program = '', ...args] = unwrap(raw)
    const name = nameOf(program)
    const lower = args.map(a => a.toLowerCase())
    if (name === 'rm') found.push(args.some(a => a === '--recursive' || (/^-[rRfivdI]+$/.test(a) && /r/i.test(a))) || lower.includes('-recurse') ? 'recursive delete' : undefined)
    else if (name === 'remove-item' || name === 'ri') found.push(lower.some(a => /^-r(ec(urse)?)?$/.test(a)) ? 'recursive delete' : undefined)
    else if (name === 'rd' || name === 'rmdir') found.push(lower.some(a => a.startsWith('/s')) ? 'recursive delete' : undefined)
    else if (name === 'chmod') found.push(args.some(a => /^0?777$|^(a|ugo)?[+=]rwx$/.test(a)) ? 'chmod 777' : undefined)
    else if (name === 'git') found.push(gitRisk(args), skipsChecks(args) ? 'skips commit checks' : undefined)
    else if (name === 'npm' || name === 'pnpm' || name === 'yarn') {
      const verbs = args.filter(a => !a.startsWith('-'))
      found.push(verbs[0] === 'publish' || (verbs[0] === 'npm' && verbs[1] === 'publish') ? 'npm publish' : undefined)
    } else if (name === 'find') {
      if (args.includes('-delete')) found.push('recursive delete')
      const at = args.findIndex(a => a === '-exec' || a === '-execdir')
      if (at >= 0) found.push(...commandRisks(args.slice(at + 1).join(' '), depth + 1))
    } else if (/^(ba|z|da)?sh$|^cmd$|^powershell$|^pwsh$/.test(name)) {
      // The text after -c is a command of its own.
      const at = lower.findIndex(a => /^-\w*c$|^\/c$|^-command$/.test(a))
      if (at >= 0) found.push(...commandRisks(args.slice(at + 1).join(' '), depth + 1))
    } else if (name === 'dropdb' || (name === 'prisma' && lower[0] === 'migrate' && lower[1] === 'reset')) found.push(args.includes('--help') ? undefined : 'drops data')
    else found.push(cloudRisk(name, args))
    // The SQL can come from a flag, a pipe or a heredoc, so the whole command is read. Also finds psql behind docker exec.
    if ((SQL_TOOLS.has(name) || (name === 'docker' && args.some(a => SQL_TOOLS.has(nameOf(a))))) && DROPS.test(cmd)) found.push('drops data')
  }
  for (const n of nested) found.push(...commandRisks(n, depth + 1))
  return [...new Set(found.filter((x): x is string => x !== undefined))]
}

/** The warnings a tool call deserves, by the label the Risk chip shows. */
export function risksOf(tool: string, input: Record<string, unknown>): string[] {
  if (typeof input.command === 'string' && input.command) return commandRisks(input.command)
  const file = typeof input.file_path === 'string' ? input.file_path : ''
  if (EDIT_TOOLS.has(tool) && /(^|[\\/])\.env(\.|$)/.test(file) && !/\.(example|sample|template)$/.test(file)) return ['edits .env']
  // A database connector, such as Supabase's execute_sql.
  if (/^mcp__.*(sql|migration)/i.test(tool) && typeof input.query === 'string' && DROPS.test(input.query)) return ['drops data']
  return /deploy/i.test(tool) && !/list|get|read/i.test(tool) ? ['deploy'] : []
}
