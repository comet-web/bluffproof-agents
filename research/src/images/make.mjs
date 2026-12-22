// node --experimental-websocket src/images/make.mjs
// Turns recorded runs from results/ into the animations in images/. Needs Microsoft Edge or Chrome, and ffmpeg.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..')
const read = f => readFileSync(join(root, f), 'utf8').trim().split('\n').map(l => JSON.parse(l))
const flow = n => JSON.parse(readFileSync(join(root, n.includes('/') ? n : `flows/${n}.json`), 'utf8'))
const nation = m => 'ABCD'[(m - 1) % 4]

// Rebuilds the timeline of a run: a step starts when the step before it has finished, unless members work in relay.
function timeline(name, run, offset = 0) {
  let now = offset
  return flow(name).steps.flatMap(step => {
    const logs = run.log.filter(l => l.step === step.id).sort((a, b) => a.member - b.member)
    const cell = l => ({ label: step.outsider ? '–' : nation(l.member), start: now, end: now + l.ms, text: l.text })
    if (step.relay) return logs.map(l => { const c = cell(l); now = c.end; return [c] })
    const column = logs.map(cell); now = Math.max(...column.map(c => c.end)); return [column]
  })
}

function sevenStyles(seed) {
  const runs = read('results/main.jsonl').filter(r => r.task === 'negotiation' && r.seed === seed)
  const names = { autocracy: 'Autocracy', hierarchy: 'Hierarchy', democracy: 'Democracy', communism: 'Communism', 'free-market': 'Free market', technocracy: 'Technocracy' }
  const get = n => runs.find(r => r.flow === n)
  const panels = Object.keys(names).map(n => { const columns = timeline(n, get(n)); return { name: names[n], columns, begin: 0, score: get(n).score, end: Math.max(...columns.flat().map(c => c.end)) } })
  const start = Math.max(...panels.map(p => p.end))
  const council = timeline('council', get('council'), start)
  const six = panels.map(p => ({ label: p.name[0], start: 0, end: p.end }))
  panels.push({ name: 'Council of all six', columns: [six, ...council], begin: start, score: get('council').score, end: Math.max(...council.flat().map(c => c.end)) })
  panels.push({ legend: [{ state: 'busy', text: 'agent thinking' }, { state: 'done', text: 'agent finished' }, { text: 'message passed on' }], name: 'How to read this', note: 'Letters A to D show whose secret numbers an agent knows. The council’s left column is the six styles.' })
  const end = Math.max(...panels.filter(p => p.end).map(p => p.end))
  return { kind: 'grid', data: { width: 960, height: 560, title: 'Seven leadership styles share out one river', subtitle: 'Replay of a real run. Each agent secretly knows only one nation’s needs. Score out of 100.', panels, end }, end }
}

function roundTable(seed) {
  const runs = read('results/confirm-negotiation.jsonl').filter(r => r.seed === seed), run = runs.find(r => r.flow === 'roundtable'), solo = runs.find(r => r.flow === 'autocracy')
  const [facts, [chair]] = timeline('templates/roundtable.json', run)
  const names = ['Aru', 'Belo', 'Cira', 'Dune']
  const delegates = facts.map((f, i) => ({ ...f, name: `Agent ${f.label}, for ${names[i]}`, lines: f.text.split('\n').filter(l => /^\s*-/.test(l)).map(l => l.replace(/^\s*-\s*/, '').replace(/\*\*/g, '').replace(/ if (it|Aru|Belo|Cira|Dune) gets (\d+).*/, ' at $2 or more')) }))
  const answer = Object.entries(run.answer).map(([k, v]) => `${k} ${v}`).join(', ')
  return { kind: 'table', data: { width: 960, height: 548, title: 'The round table: share the facts first, then decide', subtitle: 'Replay of a real run. Four agents each know one nation’s numbers. Together they must share 100 units of water.', delegates, chair: { ...chair, answer }, result: Math.round(run.score * 100), compare: `One agent alone, knowing only Aru’s numbers, scored ${Math.round(solo.score * 100)} on the same problem.` }, end: chair.end }
}

function frontier() {
  const all = read('results/frontier.jsonl')
  const names = { 'all-facts': 'One agent, all the facts', roundtable: 'Round table', hierarchy: 'Hierarchy', communism: 'Communism', technocracy: 'Technocracy', council: 'Council of all six', democracy: 'Democracy', 'free-market': 'Free market', autocracy: 'One agent (autocracy)', editor: 'Editor' }
  const columns = [['hiddenbench', 'HiddenBench', 'teamwork with split facts'], ['arxivmath', 'ArXivMath', 'research maths, Nov 2026'], ['arc', 'ARC-AGI-2', 'abstract puzzles']].filter(([t]) => all.some(r => r.task === t))
  const rows = Object.entries(names).map(([f, name]) => ({ name, cells: columns.map(([t]) => { const own = all.filter(r => r.flow === f && r.task === t); return own.length ? { solved: own.reduce((s, r) => s + r.score, 0), of: own.length } : null }) }))
  return { kind: 'bars', data: { width: 960, height: 470, title: 'Small agents on three research benchmarks', subtitle: 'Problems solved. In HiddenBench, “one agent (autocracy)” knows only its own share of the facts.', columns: columns.map(([, name, note]) => ({ name, note })), rows } }
}

async function browser() {
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
  const profile = mkdtempSync(join(tmpdir(), 'civ-img-'))
  const p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', 'about:blank'])
  const url = await new Promise((ok, no) => { let s = ''; p.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]) }); setTimeout(() => no(new Error('browser did not start')), 20000) })
  const page = (await (await fetch(`http://${new URL(url).host}/json/list`)).json()).find(x => x.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r))
  let id = 0; const wait = new Map()
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id) })
  const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, m => m.error ? no(new Error(m.error.message)) : ok(m.result)); ws.send(JSON.stringify({ id, method, params })) })
  const run = async expression => { const r = await send('Runtime.evaluate', { expression }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value }
  return { send, run, close: async () => { await send('Browser.close').catch(() => {}); await new Promise(r => setTimeout(r, 800)); try { rmSync(profile, { recursive: true, force: true }) } catch {} } }
}

const only = process.argv[2]
const jobs = { 'seven-styles': [sevenStyles(3), 3.2], 'round-table': [roundTable(105), 1.5] }   // recorded time runs this many times faster
if (existsSync(join(root, 'results/frontier.jsonl'))) jobs.frontier = [frontier(), 0]
const FPS = 12, HOLD = 4
mkdirSync(join(root, '..', 'images'), { recursive: true })
const b = await browser()
await b.send('Page.navigate', { url: pathToFileURL(join(here, 'scene.html')).href })
await new Promise(r => setTimeout(r, 700))
for (const [name, [{ kind, data, end }, speed]] of Object.entries(jobs)) {
  if (only && only !== name) continue
  const frames = mkdtempSync(join(tmpdir(), 'civ-frames-'))
  await b.send('Emulation.setDeviceMetricsOverride', { width: data.width, height: data.height, deviceScaleFactor: 1, mobile: false })
  await b.run(`scene(${JSON.stringify(kind)}, ${JSON.stringify(data)})`)
  if (!speed) {   // a still picture, at double size so it stays sharp
    await b.send('Emulation.setDeviceMetricsOverride', { width: data.width, height: data.height, deviceScaleFactor: 2, mobile: false })
    await b.run('frame(0)')
    writeFileSync(join(root, 'images', `${name}.png`), Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
    console.log(name, 'ok'); rmSync(frames, { recursive: true, force: true }); continue
  }
  const count = Math.ceil((end / 1000 / speed + HOLD) * FPS)
  for (let i = 0; i < count; i++) {
    await b.run(`frame(${i / FPS * 1000 * speed})`)
    const shot = await b.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(frames, `${String(i).padStart(4, '0')}.png`), Buffer.from(shot.data, 'base64'))
  }
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(frames, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', join(root, 'images', `${name}.gif`)], { encoding: 'utf8' })
  console.log(name, count, 'frames', r.status === 0 ? 'ok' : r.stderr)
  rmSync(frames, { recursive: true, force: true })
}
await b.close()
