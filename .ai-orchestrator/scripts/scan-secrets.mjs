// scan-secrets.mjs (private-car-v1, PCAR-66, PCAR-94, PCAR-96): tells whether files hold a secret of the kit, such as
// the basic auth of Development, without the value ever reaching a command line or an output. qa had no allowed way to
// check its own evidence: gh-guard keeps the password off command lines, and qa built the name of the variable from
// pieces to get round it. The script reads the values from its own environment (lib/quality/secret-values.mjs: the
// basic auth as it is, in a URL and as base64 of user:password, and the tokens of the kit) and prints each file with
// hits, its count and the name of the variable. Folders are read whole, links are not followed.
//   node .ai-orchestrator/scripts/scan-secrets.mjs <file or folder>...
// Exits 0 when no file holds a secret, 1 when one does, 2 when it cannot tell: no secret set, or a path missing.
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { countSecrets, MIN_SECRET_LENGTH, secretValues } from '../lib/quality/secret-values.mjs';

const USAGE = 'usage: node .ai-orchestrator/scripts/scan-secrets.mjs <file or folder>...';
// Where a scan of a whole worktree would spend its time on files no agent writes evidence to.
const SKIPPED = new Set(['.git', 'node_modules']);

function cannotTell(message) {
  console.error(`scan-secrets: ${message}`);
  process.exit(2);
}

const paths = process.argv.slice(2);
if (paths.length === 0) cannotTell(`name the files or folders to read\n${USAGE}`);
const values = secretValues(process.env);
if (values.length === 0) {
  cannotTell(`no secret to look for: none of E2E_HTTP_PASSWORD, AO_ENV_AUTH or a token of the kit is set in this environment with ${MIN_SECRET_LENGTH} characters or more, so this says nothing about the files`);
}

const files = [];
function walk(path) {
  let stat;
  try {
    stat = lstatSync(path);
  } catch {
    cannotTell(`${path} does not exist`);
  }
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    for (const name of readdirSync(path).sort()) if (!SKIPPED.has(name)) walk(join(path, name));
    return;
  }
  if (stat.isFile()) files.push(path);
}
for (const path of paths) walk(path);

let hits = 0;
let holding = 0;
for (const file of files) {
  const found = countSecrets(readFileSync(file), values);
  if (found.length === 0) continue;
  const count = found.reduce((sum, { count: n }) => sum + n, 0);
  hits += count;
  holding += 1;
  console.log(`${file}: ${count} (${found.map(({ name }) => name).join(', ')})`);
}
const filesText = `${files.length} file${files.length === 1 ? '' : 's'}`;
if (hits === 0) {
  console.log(`scan-secrets: no secret in ${filesText}`);
} else {
  console.log(`scan-secrets: ${hits} hit${hits === 1 ? '' : 's'} in ${holding} of ${filesText}: remove the value from each file, and say so in your answer`);
  process.exitCode = 1;
}
