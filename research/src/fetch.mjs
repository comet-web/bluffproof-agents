// node src/fetch.mjs [--hard]   (--hard adds 700 MB of contest problems)
// Downloads public research benchmarks into data/. That folder is not published:
// copies of test questions on the web end up in AI training data and spoil the test.
import { createReadStream, createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'

const data = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
mkdirSync(data, { recursive: true })
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json() }
const save = (name, rows) => { writeFileSync(join(data, name), JSON.stringify(rows)); console.log(name, rows.length, 'tasks') }

// LiveCodeBench, the two newest parts, CC licence, https://livecodebench.github.io
// The hidden tests are packed as a Python pickle. Only the JSON text inside it is read, so nothing from the file is executed.
if (process.argv.includes('--hard')) {
  const hidden = s => { const b = inflateSync(Buffer.from(s, 'base64')); return JSON.parse(b.subarray(b.indexOf('[{"'), b.lastIndexOf('}]') + 2).toString('utf8')) }
  for (const d of ['lcb', 'more']) mkdirSync(join(data, d), { recursive: true })
  for (const [part, name] of [['test6', 'livecode.json'], ['test5', 'livecode-more.json']]) {
    const file = join(data, `lcb/${part}.jsonl`), tasks = []
    if (!existsSync(file)) await pipeline((await fetch(`https://huggingface.co/datasets/livecodebench/code_generation_lite/resolve/main/${part}.jsonl`)).body, createWriteStream(file))
    for await (const line of createInterface({ input: createReadStream(file) })) {
      const r = JSON.parse(line)
      if (part === 'test5' && r.difficulty !== 'hard') continue
      if (r.platform === 'leetcode' || r.difficulty === 'easy') continue
      const open = JSON.parse(r.public_test_cases), rest = r.private_test_cases.startsWith('[') ? JSON.parse(r.private_test_cases) : hidden(r.private_test_cases)
      const tests = [...open, ...rest].map(({ input, output }) => ({ input, output }))
      // Very large tests would need more memory than a normal computer has to spare.
      const small = tests.filter((t, i) => i < open.length || t.input.length + t.output.length < 3e6)
      const task = { id: r.question_id, date: r.contest_date.slice(0, 10), difficulty: r.difficulty, question: r.question_content, open: open.length }
      // All tests of the older part together are too long for one file.
      if (part === 'test5') writeFileSync(join(data, `more/${task.id}.json`), JSON.stringify(small))
      tasks.push(part === 'test5' ? { ...task, all: tests.length, used: small.length } : { ...task, tests })
    }
    save(name, tasks)
  }
  process.exit()
}

await Promise.all([
  // HiddenBench, MIT licence, https://arxiv.org/abs/2505.11556
  get('https://huggingface.co/datasets/YuxuanLi1225/HiddenBench/resolve/main/benchmark.json').then(rows => save('hiddenbench.json', rows)),
  // ArXivMath November 2026, CC BY-SA 4.0, https://matharena.ai
  get('https://datasets-server.huggingface.co/rows?dataset=MathArena%2Farxivmath-1126&config=default&split=train&offset=0&length=100').then(j => save('arxivmath.json', j.rows.map(r => r.row))),
  // BrokenArXiv November 2026, CC BY-SA 4.0, and HMMT February 2026, CC BY-NC-SA 4.0, https://matharena.ai
  ...['brokenarxiv-1126', 'hmmt_feb_2026'].map(name => get(`https://datasets-server.huggingface.co/rows?dataset=MathArena%2F${name}&config=default&split=train&offset=0&length=100`).then(j => save(`${name}.json`, j.rows.map(r => r.row)))),
  // HumanEval in JavaScript from MultiPL-E, MIT licence, https://github.com/nuprl/MultiPL-E
  Promise.all([0, 100].map(offset => get(`https://datasets-server.huggingface.co/rows?dataset=nuprl%2FMultiPL-E&config=humaneval-js&split=test&offset=${offset}&length=100`))).then(parts => save('humaneval-js.json', parts.flatMap(j => j.rows.map(r => r.row)))),
  // ARC-AGI-2 public evaluation set, Apache 2.0, https://github.com/arcprize/ARC-AGI-2
  (async () => {
    const files = (await get('https://api.github.com/repos/arcprize/ARC-AGI-2/contents/data/evaluation')).filter(f => f.name.endsWith('.json'))
    const rows = []
    for (let i = 0; i < files.length; i += 15) rows.push(...await Promise.all(files.slice(i, i + 15).map(async f => ({ id: f.name.replace('.json', ''), ...await get(f.download_url) }))))
    save('arc-agi-2.json', rows)
  })()
])
