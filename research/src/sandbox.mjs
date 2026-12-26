// Runs code written by a model in its own process with a time limit. The process has no file access, and the code runs in an
// empty context (node:vm) without fetch, require or process. That contains mistakes. It is not a barrier against hostile code.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const me = fileURLToPath(import.meta.url)
if (process.argv[2] === '--child') {
  const { runInNewContext } = await import('node:vm')
  let s = ''
  for await (const d of process.stdin) s += d
  const { code, name, calls, each, all } = JSON.parse(s)
  const box = Object.create(null)
  // Every use of a global such as Math goes through the context and is about 100 times slower than usual. As locals they are fast.
  const names = runInNewContext('Object.getOwnPropertyNames(globalThis)').filter(n => /^[A-Za-z]\w*$/.test(n) && !['globalThis', 'undefined', 'eval'].includes(n))
  const wrapped = `var ${name} = (({ ${names} }) => (() => { ${code}\n; return ${name} })())(globalThis)`
  let failed = false
  const out = calls.map((args, i) => {
    if (failed && i >= all) return { error: 'not run' }
    try {
      const js = `${wrapped}\n;JSON.stringify([${name}(...${JSON.stringify(args)})], (k, v) => typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)`
      return { value: JSON.parse(runInNewContext(js, box, { timeout: each }))[0] }
    } catch (e) { failed = true; return { error: String(e?.message ?? e).slice(0, 200) } }
    finally { for (const k of Object.keys(box)) delete box[k] }
  })
  process.stdout.write(JSON.stringify(out))
}

/** Calls the function `name` from `code` once per entry in `calls`. Gives [{ value } | { error }].
 * `limit` is the time in ms for all calls together, and `each` for one call. After the first `all` calls, it stops at the first error. */
export function runCode(code, name, calls, limit = 20000, each = 2000, all = Infinity) {
  return new Promise(done => {
    const p = spawn(process.execPath, ['--experimental-permission', `--allow-fs-read=${me}`, '--no-warnings', me, '--child'], { windowsHide: true, env: {} })
    let out = '', err = ''
    const timer = setTimeout(() => p.kill(), limit)
    p.stdout.on('data', d => out += d)
    p.stderr.on('data', d => err += d)
    p.on('close', () => { clearTimeout(timer); try { done(JSON.parse(out)) } catch { done(calls.map(() => ({ error: err.slice(0, 200) || 'timed out' }))) } })
    p.stdin.end(JSON.stringify({ code: code.replace(/^\s*export\s+(default\s+)?/gm, ''), name, calls, each, all: Math.min(all, calls.length) }))
  })
}
export const codeIn = (text, lang = 'js|javascript') => [...text.matchAll(new RegExp('```(?:' + lang + ')?\\s*\\n([\\s\\S]*?)```', 'g'))].at(-1)?.[1] ?? null
