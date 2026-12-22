// Opens a page written by a model in a headless browser without network access, and drives it with real key presses and clicks.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const exe = () => ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const KEYS = { Tab: 9, Enter: 13, Escape: 27, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35 }

export async function openBrowser() {
  const profile = mkdtempSync(join(tmpdir(), 'civ-web-'))
  const p = spawn(exe(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'])
  const url = await new Promise((ok, no) => { let s = ''; p.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]) }); setTimeout(() => no(new Error('browser did not start')), 20000) })
  const ws = new WebSocket(url); await new Promise(ok => ws.onopen = ok)
  let id = 0; const waiting = new Map(), listeners = new Set()
  ws.onmessage = m => { const j = JSON.parse(m.data); if (j.id) { const w = waiting.get(j.id); waiting.delete(j.id); j.error ? w.no(new Error(j.error.message)) : w.ok(j.result) } else listeners.forEach(l => l(j)) }
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })) })
  const wait = ms => new Promise(go => setTimeout(go, ms))
  let n = 0

  /** Runs use(page) on a fresh tab with its own storage. */
  async function visit(html, use) {
    const file = join(profile, `page${++n}.html`); writeFileSync(file, html)
    const { browserContextId } = await send('Target.createBrowserContext')
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const s = (m, q) => send(m, q, sessionId), errors = []
    const listen = j => { if (j.sessionId !== sessionId) return
      if (j.method === 'Runtime.exceptionThrown') errors.push(j.params.exceptionDetails.exception?.description?.split('\n')[0] ?? j.params.exceptionDetails.text)
      if (j.method === 'Page.javascriptDialogOpening') s('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}) }
    listeners.add(listen)
    const limit = (job, ms = 8000) => Promise.race([job, wait(ms).then(() => { throw new Error('page did not respond') })])
    const page = {
      errors,
      eval: async js => { const r = await limit(s('Runtime.evaluate', { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true })); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] ?? 'error'); return r.result.value },
      key: async (key, mods = 0) => { const q = { key: key === 'Space' ? ' ' : key, code: key, windowsVirtualKeyCode: KEYS[key], modifiers: mods, ...(key === 'Enter' ? { text: '\r' } : key === 'Space' ? { text: ' ' } : {}) }; await s('Input.dispatchKeyEvent', { type: q.text ? 'keyDown' : 'rawKeyDown', ...q }); await s('Input.dispatchKeyEvent', { type: 'keyUp', ...q }); await wait(40) },
      type: async (sel, text) => { await page.eval(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no element ${sel}'); e.focus(); e.select?.()`); await s('Input.insertText', { text: String(text) }); await wait(60) },
      set: async (sel, v) => { await page.eval(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no element ${sel}'); e.focus(); const p = Object.getPrototypeOf(e); Object.getOwnPropertyDescriptor(p, 'value').set.call(e, ${JSON.stringify(String(v))}); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }))`); await wait(60) },
      click: async sel => { await page.eval(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no element ${sel}'); e.scrollIntoView({ block: 'center' }); if (e.focus) e.focus(); e.click()`); await wait(60) },
      size: async (width, height = 800) => { await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await wait(80) },
      dark: async on => { await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: on ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] }); await wait(350) },
      load: async () => { await s('Page.navigate', { url: pathToFileURL(file).href }); for (let i = 0; i < 50; i++) { await wait(60); if (await page.eval('return document.readyState').catch(() => '') === 'complete') break } await wait(120) },
      shot: async () => Buffer.from((await s('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
      wait
    }
    try { await s('Page.enable'); await s('Runtime.enable'); await page.size(1100); await page.dark(false); await page.load(); return await use(page) }
    finally { listeners.delete(listen); await send('Target.closeTarget', { targetId }).catch(() => {}); await send('Target.disposeBrowserContext', { browserContextId }).catch(() => {}) }
  }
  return { visit, close: async () => { await send('Browser.close').catch(() => {}); p.kill(); await wait(500); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch {} } }
}
