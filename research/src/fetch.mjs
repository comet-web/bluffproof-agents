// node src/fetch.mjs
// Downloads public research benchmarks into data/. That folder is not published:
// copies of test questions on the web end up in AI training data and spoil the test.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const data = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
mkdirSync(data, { recursive: true })
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json() }
const save = (name, rows) => { writeFileSync(join(data, name), JSON.stringify(rows)); console.log(name, rows.length, 'tasks') }

await Promise.all([
  // HiddenBench, MIT licence, https://arxiv.org/abs/2505.11556
  get('https://huggingface.co/datasets/YuxuanLi1225/HiddenBench/resolve/main/benchmark.json').then(rows => save('hiddenbench.json', rows)),
  // ArXivMath November 2026, CC BY-SA 4.0, https://matharena.ai
  get('https://datasets-server.huggingface.co/rows?dataset=MathArena%2Farxivmath-1126&config=default&split=train&offset=0&length=100').then(j => save('arxivmath.json', j.rows.map(r => r.row))),
  // BrokenArXiv November 2026, CC BY-SA 4.0, and HMMT February 2026, CC BY-NC-SA 4.0, https://matharena.ai
  ...['brokenarxiv-1126', 'hmmt_feb_2026'].map(name => get(`https://datasets-server.huggingface.co/rows?dataset=MathArena%2F${name}&config=default&split=train&offset=0&length=100`).then(j => save(`${name}.json`, j.rows.map(r => r.row)))),
  // ARC-AGI-2 public evaluation set, Apache 2.0, https://github.com/arcprize/ARC-AGI-2
  (async () => {
    const files = (await get('https://api.github.com/repos/arcprize/ARC-AGI-2/contents/data/evaluation')).filter(f => f.name.endsWith('.json'))
    const rows = []
    for (let i = 0; i < files.length; i += 15) rows.push(...await Promise.all(files.slice(i, i + 15).map(async f => ({ id: f.name.replace('.json', ''), ...await get(f.download_url) }))))
    save('arc-agi-2.json', rows)
  })()
])
