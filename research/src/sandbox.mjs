// Runs code written by a model in its own process with a time limit. The process has no file access, and the code runs in an
// empty context (node:vm) without fetch, require or process. That contains mistakes. It is not a barrier against hostile code.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const me = fileURLToPath(import.meta.url)
if (process.argv[2] === '--child') {
  const { runInNewContext } = await import('node:vm')
  let s = ''
  for await (const d of process.stdin) s += d
  const { code, name, calls } = JSON.parse(s)
  const box = Object.create(null)
  const out = calls.map(args => {
    try {
      const js = `${code}\n;JSON.stringify([${name}(...${JSON.stringify(args)})], (k, v) => typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)`
      return { value: JSON.parse(runInNewContext(js, box, { timeout: 2000 }))[0] }
    } catch (e) { return { error: String(e?.message ?? e).slice(0, 200) } }
    finally { for (const k of Object.keys(box)) delete box[k] }
  })
  process.stdout.write(JSON.stringify(out))
}

/** Calls the function `name` from `code` once per entry in `calls`. Gives [{ value } | { error }]. */
export function runCode(code, name, calls) {
  // `const f = ...` twice in one context would clash, so every call gets its own scope.
  const wrapped = `var ${name} = (() => { ${code.replace(/^\s*export\s+(default\s+)?/gm, '')}\n; return ${name} })()`
  return new Promise(done => {
    const p = spawn(process.execPath, ['--experimental-permission', `--allow-fs-read=${me}`, '--no-warnings', me, '--child'], { windowsHide: true, env: {} })
    let out = '', err = ''
    const timer = setTimeout(() => p.kill(), 20000)
    p.stdout.on('data', d => out += d)
    p.stderr.on('data', d => err += d)
    p.on('close', () => { clearTimeout(timer); try { done(JSON.parse(out)) } catch { done(calls.map(() => ({ error: err.slice(0, 200) || 'timed out' }))) } })
    p.stdin.end(JSON.stringify({ code: wrapped, name, calls }))
  })
}
export const codeIn = (text, lang = 'js|javascript') => [...text.matchAll(new RegExp('```(?:' + lang + ')?\\s*\\n([\\s\\S]*?)```', 'g'))].at(-1)?.[1] ?? null
