// QR codes for the tracked redirect links https://www.iljuchin.com/qr/<target>/<label> (docs/qr-links.md).
//   cd tools && npm ci                       once, installs the "qrcode" package
//   node tools/qr.mjs                        guided: asks for targets, kind, topic, month; makes the PNGs,
//                                            adds the label to the registry in docs/qr-links.md, opens the folder
//   node tools/qr.mjs <target> <label>       one PNG, e.g. node tools/qr.mjs li offer-fleet-2026-12
//   node tools/qr.mjs --all                  every row of the label registry x its targets
// Output: tools/out/qr-<target>-<label>.png (1200 x 1200 px, #2B4A7A on white, quiet zone 4 modules,
// error correction M, no logo). Uses the same target list and label rule as the redirect (api/_qr.js).
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const require = createRequire(import.meta.url);
const { TARGETS, KINDS, isTarget, isLabel } = require('../api/_qr.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const DOC = path.join(HERE, '..', 'docs', 'qr-links.md');
const BASE = 'https://www.iljuchin.com/qr';
const REGISTRY = '5. Label registry';

function fail(msg) {
  console.error(`qr: ${msg}`);
  process.exit(1);
}

function problem(target, label) {
  if (!isTarget(target)) return `unknown target "${target}" (known: ${Object.keys(TARGETS).join(', ')})`;
  if (!isLabel(label)) return `invalid label "${label}" (rule: <kind>-<topic>-<yyyy>-<mm>[-v2], at most 40 characters)`;
  return null;
}

function check(target, label) {
  const p = problem(target, label);
  if (p) fail(p);
}

// Label registry rows: | `label` | targets | description | created | material file | status |
function registry() {
  const text = fs.readFileSync(DOC, 'utf8');
  const section = text.split(/^## /m).find((s) => s.startsWith(REGISTRY));
  if (!section) fail(`section "${REGISTRY}" not found in docs/qr-links.md`);
  const rows = [];
  for (const line of section.split('\n')) {
    const cells = line.split('|').map((c) => c.trim().replace(/`/g, ''));
    if (cells.length < 4 || !isLabel(cells[1])) continue;
    rows.push({ label: cells[1], targets: cells[2].split(',').map((t) => t.trim()).filter(Boolean) });
  }
  return rows;
}

// Adds a row after the last row of the registry table (or updates the targets of an existing row).
function addToRegistry(label, targets, description, created) {
  const lines = fs.readFileSync(DOC, 'utf8').split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## ${REGISTRY}`));
  let last = -1;
  for (let i = start + 1; i < lines.length && !lines[i].startsWith('## '); i++) {
    if (lines[i].startsWith('|')) last = i;
    const cells = lines[i].split('|').map((c) => c.trim().replace(/`/g, ''));
    if (cells[1] === label) {
      const known = cells[2].split(',').map((t) => t.trim()).filter(Boolean);
      cells[2] = [...new Set([...known, ...targets])].join(', ');
      cells[1] = `\`${label}\``;
      lines[i] = cells.join(' | ').trim();
      fs.writeFileSync(DOC, lines.join('\n'));
      return 'updated';
    }
  }
  if (last < 0) fail('label registry table not found in docs/qr-links.md');
  lines.splice(last + 1, 0, `| \`${label}\` | ${targets.join(', ')} | ${description.replace(/\|/g, '/')} | ${created} | (fill in) | draft |`);
  fs.writeFileSync(DOC, lines.join('\n'));
  return 'added';
}

async function make(target, label) {
  check(target, label);
  const url = `${BASE}/${target}/${label}`;
  const file = path.join(OUT, `qr-${target}-${label}.png`);
  await QRCode.toFile(file, url, {
    errorCorrectionLevel: 'M',
    margin: 4,
    width: 1200,
    color: { dark: '#2B4A7AFF', light: '#FFFFFFFF' },
  });
  console.log(`  ${path.relative(process.cwd(), file)}  ->  ${url}`);
}

// Lowercase, no diacritics, words joined by hyphens: "Six Competencies" -> "six-competencies".
function slug(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

async function guided() {
  // Answers are queued line by line, so the script works typed by hand and with piped input.
  const rl = readline.createInterface({ input: process.stdin });
  const lines = [];
  const waiting = [];
  rl.on('line', (l) => (waiting.length ? waiting.shift()(l) : lines.push(l)));
  rl.on('close', () => waiting.splice(0).forEach((w) => w('')));
  const next = () => (lines.length ? Promise.resolve(lines.shift()) : new Promise((r) => waiting.push(r)));
  const ask = async (q, def = '') => {
    process.stdout.write(def ? `${q} [${def}]: ` : `${q}: `);
    return (await next()).trim() || def;
  };
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  console.log('New QR code (Enter = value in brackets)\n');
  console.log(`Targets: ${Object.entries(TARGETS).map(([k, v]) => `${k} = ${v.url}`).join('\n         ')}`);
  const targets = (await ask('Targets, separated by commas', 'li, fb')).split(',').map((t) => t.trim()).filter(Boolean);
  for (const t of targets) if (!isTarget(t)) fail(problem(t, 'offer-x-2000-01'));
  console.log(`Kinds: ${KINDS.join(', ')}`);
  const kind = await ask('Kind', 'offer');
  if (!KINDS.includes(kind)) fail(`unknown kind "${kind}" (known: ${KINDS.join(', ')})`);
  const topic = slug(await ask('Topic, 1 to 3 English words (e.g. fleet, six competencies)'));
  const created = await ask('Year and month the material is made', month);
  const version = (await ask('Version (empty for the first one, or 2, 3 …)')).replace(/^v/i, '');
  const label = [kind, topic, created, version && `v${version}`].filter(Boolean).join('-');
  const p = problem(targets[0], label);
  if (p) fail(p);
  const description = await ask('Short description for the registry', `${kind[0].toUpperCase()}${kind.slice(1)}: ${topic.replace(/-/g, ' ')}`);
  rl.close();
  console.log(`\nLabel: ${label}`);
  for (const t of targets) await make(t, label);
  console.log(`Registry in docs/qr-links.md: ${addToRegistry(label, targets, description, created)}`);
  if (process.platform === 'darwin') execFile('open', [OUT]);
}

const args = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
if (args.length === 0) {
  await guided();
} else if (args[0] === '--all' && args.length === 1) {
  const rows = registry().flatMap((r) => r.targets.map((t) => [t, r.label]));
  if (!rows.length) fail('no valid rows in the label registry');
  rows.forEach(([t, l]) => check(t, l)); // validate everything before writing anything
  for (const [t, l] of rows) await make(t, l);
} else if (args.length === 2) {
  await make(args[0], args[1]);
} else {
  fail('usage: node tools/qr.mjs  |  node tools/qr.mjs <target> <label>  |  node tools/qr.mjs --all');
}
