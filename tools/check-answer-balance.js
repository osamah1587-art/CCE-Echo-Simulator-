#!/usr/bin/env node
// Answer-cue check for data.js. Run from repo root before every push:
//   node tools/check-answer-balance.js            -> fails on any flagged question NOT in the baseline
//   node tools/check-answer-balance.js --all      -> lists every flagged question, including baseline ones
//   node tools/check-answer-balance.js --rebaseline (only after fixing old questions)
// Per question: correct ≤1.5× mean distractor length; if strictly longest, ≤1.25×; correct must not be the
// only option with a " — " explanation; no always/never/only/all/none in distractors unless correct has one.
// Whole bank: correct strictly longest in ≤30%; mean length ratio 0.90–1.15.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), baseFile = path.join(__dirname, 'answer-balance-baseline.json');
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'data.js'), 'utf8') + ';this.Q=Q', ctx);
const Q = ctx.Q;
const id = x => x.bimg ? 'X' + x.n : x.bk ? 'B' + x.bk + '_' + x.n : x.lec ? 'L' + x.lec + '_' + x.n : (x.src === 'Practice' ? 'P' : 'T') + x.n;
const ABS = /\b(always|never|only|all|none)\b/i;
const flagged = {}; let longest = 0, ratioSum = 0;
Q.forEach(q => {
  const L = q.opts.map(o => o.length), c = L[q.ans], o = L.filter((_, j) => j !== q.ans);
  const r = c / (o.reduce((x, y) => x + y, 0) / o.length), isLong = c > Math.max(...o);
  ratioSum += r; if (isLong) longest++;
  const why = [];
  if (r > 1.5) why.push('correct ' + r.toFixed(2) + '× longer');
  else if (isLong && r > 1.25) why.push('correct longest at ' + r.toFixed(2) + '×');
  if (/ — /.test(q.opts[q.ans]) && !q.opts.some((x, j) => j !== q.ans && / — /.test(x))) why.push('only correct has " — "');
  if (!ABS.test(q.opts[q.ans]) && q.opts.some((x, j) => j !== q.ans && ABS.test(x))) why.push('absolute word only in distractors');
  if (why.length) flagged[id(q)] = why.join('; ') + ' — ' + q.stem.slice(0, 60);
});
const arg = process.argv[2];
if (arg === '--rebaseline') { fs.writeFileSync(baseFile, JSON.stringify(Object.keys(flagged).sort(), null, 0)); console.log('Baseline written:', Object.keys(flagged).length); process.exit(0); }
const base = new Set(fs.existsSync(baseFile) ? JSON.parse(fs.readFileSync(baseFile, 'utf8')) : []);
const fresh = Object.keys(flagged).filter(k => !base.has(k));
const pct = 100 * longest / Q.length, mean = ratioSum / Q.length;
console.log(`${Q.length} questions · correct longest ${pct.toFixed(0)}% · mean ratio ${mean.toFixed(2)} · flagged ${Object.keys(flagged).length} (baseline ${base.size}, new ${fresh.length})`);
(arg === '--all' ? Object.keys(flagged) : fresh).forEach(k => console.log('  ' + k + ': ' + flagged[k]));
const bankFail = pct > 30 || mean < 0.9 || mean > 1.15;
if (bankFail) console.log('BANK FAIL: target longest ≤30% and ratio 0.90–1.15');
process.exit(fresh.length || bankFail ? 1 : 0);
