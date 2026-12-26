// node --experimental-websocket images/source/make.mjs [bluff|showdown|ask] [--still 1500,4400]
// Renders the animations in images/ from promo.html. Needs Microsoft Edge or Chrome, and ffmpeg.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openBrowser } from '../../research/src/page.mjs'

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), FPS = 20
const still = args.includes('--still') ? args[args.indexOf('--still') + 1].split(',').map(Number) : null
const names = args.filter(a => ['bluff', 'showdown', 'ask'].includes(a)), dir = mkdtempSync(join(tmpdir(), 'bluffproof-'))

// The cards in "showdown" are the saved scores, one card per problem.
const scores = file => readFileSync(join(here, '../../research/results', file), 'utf8').trim().split('\n').map(l => JSON.parse(l))
const rows = names.length && !names.includes('showdown') ? [] : scores('more-models.jsonl').filter(r => r.test === 'facts' && r.model === 'haiku')
// Only problems that both ways finished. The model refused one problem in the vote.
const both = new Set(rows.filter(r => r.flow === 'vote' && rows.some(x => x.flow === 'round-table' && x.seed === r.seed)).map(r => r.seed))
const wins = flow => rows.filter(r => r.flow === flow && both.has(r.seed)).sort((a, b) => a.seed - b.seed).map(r => r.score)
const DATA = { vote: wins('vote'), table: wins('round-table'), note: 'Real scores from HiddenBench, a public test. Claude Haiku 5.5. The code and scores are in this repo.' }

const browser = await openBrowser()
for (const name of names.length ? names : ['bluff', 'showdown', 'ask'])
  await browser.visit(readFileSync(join(here, 'promo.html'), 'utf8'), async page => {
    await page.size(1000, 500)
    const { end, poster } = await page.eval(`window.DATA = ${JSON.stringify(DATA)}; await document.fonts.ready; return start('${name}')`)
    const shot = async (t, file) => { await page.eval(`scene.draw(${t}); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`); writeFileSync(file, await page.shot()) }
    if (still) { mkdirSync(join(here, 'stills'), { recursive: true }); for (const t of still) await shot(t, join(here, 'stills', `${name}-${t}.png`)); return }
    // The loop starts on its closing picture, so a still preview is never an empty table.
    const count = Math.floor(end * FPS / 1000), first = Math.floor(poster * FPS / 1000)
    for (let i = 0; i < count; i++) await shot((first + i) % count * 1000 / FPS, join(dir, `${name}-${String(i).padStart(4, '0')}.png`))
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, `${name}-%04d.png`), '-vf', 'split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle', '-loop', '0', join(here, '..', `${name}.gif`)], { encoding: 'utf8' })
    if (r.status) throw new Error(r.stderr)
  })
await browser.close(); rmSync(dir, { recursive: true, force: true }); process.exit(0)
