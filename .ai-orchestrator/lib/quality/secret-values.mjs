// The secrets an agent run may print, and how to find them in its output (private-car-v1, PCAR-16, PCAR-56, PCAR-94).
// qa printed the basic auth of Development into its run log, with curl -w %{url_effective} and %{redirect_url} on a URL
// that held user:password@, and the main session masked .ai/runs/<KEY>/*.jsonl by hand; qa could not check its own
// evidence either, since gh-guard keeps the password off command lines (PCAR-66, PCAR-96). ao-step masks each line of a
// run's log with maskSecrets, and scripts/scan-secrets.mjs counts hits with countSecrets, printing no value. Pure.

// What a masked value becomes.
export const MASK = '[masked]';

// A shorter value would mask ordinary words of a log, and a hit would tell nothing.
export const MIN_SECRET_LENGTH = 6;

// user:password, the basic auth of Development and Staging: AO_ENV_AUTH in your session, E2E_HTTP_USER and
// E2E_HTTP_PASSWORD in the run of qa (lib/workflow/qa.mjs basicAuthEnv).
const PAIRS = [
  { name: 'AO_ENV_AUTH', pair: (env) => splitPair(env.AO_ENV_AUTH) },
  { name: 'E2E_HTTP_PASSWORD', pair: (env) => (env.E2E_HTTP_PASSWORD ? { user: env.E2E_HTTP_USER ?? '', password: env.E2E_HTTP_PASSWORD } : null) },
];

// The tokens of the kit: the read token of an agent, the CI token, your admin tokens, the read token of the deployer,
// and the Jira token of the agents' MCP server.
const TOKENS = ['GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN', 'JIRA_CI_TOKEN', 'JIRA_ADMIN_TOKEN', 'JIRA_ADMIN_CLASSIC_TOKEN', 'AO_JIRA_READ_TOKEN', 'ATLASSIAN_AGENT_TOKEN'];

// The names secretValues reads, for a message that says what was looked for.
export const SECRET_VARIABLES = [...PAIRS.map(({ name }) => name), 'E2E_HTTP_USER', ...TOKENS];

function splitPair(value) {
  if (typeof value !== 'string' || value === '') return null;
  const at = value.indexOf(':');
  return at < 0 ? { user: '', password: value } : { user: value.slice(0, at), password: value.slice(at + 1) };
}

// env → [{ name, forms }]: the forms in which each secret set in env may show. A password shows as it is, in a URL
// (encoded), and in an Authorization: Basic header (base64 of user:password); a token as it is. A form already looked
// for under another name, or shorter than MIN_SECRET_LENGTH, is left out, and a name with no form left.
export function secretValues(env) {
  const seen = new Set();
  const values = [];
  const add = (name, forms) => {
    const kept = [...new Set(forms)].filter((form) => form.length >= MIN_SECRET_LENGTH && !seen.has(form));
    if (kept.length === 0) return;
    kept.forEach((form) => seen.add(form));
    values.push({ name, forms: kept });
  };
  for (const { name, pair } of PAIRS) {
    const found = pair(env);
    if (!found || found.password.length < MIN_SECRET_LENGTH) continue;
    const { user, password } = found;
    add(name, [password, encodeURIComponent(password), ...(user ? [Buffer.from(`${user}:${password}`).toString('base64')] : [])]);
  }
  for (const name of TOKENS) if (env[name]) add(name, [env[name]]);
  return values;
}

// The password of a URL such as https://user:password@host or postgres://app:password@localhost, whatever it is. The
// user stays, so a log still tells who called. Neither part may hold a quote or a backslash, which ends a JSON string.
const URL_CREDENTIAL = /\b([a-z][a-z0-9+.-]*:\/\/[^\s:@/?#"'\\]+):([^\s@/?#"'\\]+)@/gi;

// text with every form of values, and the password of every URL, replaced by MASK. Longer forms go first, so a form
// that holds a shorter one is masked whole.
export function maskSecrets(text, values) {
  const forms = values.flatMap(({ forms: list }) => list).sort((a, b) => b.length - a.length);
  let masked = String(text);
  for (const form of forms) masked = masked.replaceAll(form, MASK);
  return masked.replace(URL_CREDENTIAL, `$1:${MASK}@`);
}

// The hits of each secret in a string or a Buffer: [{ name, count }], only those with a hit.
export function countSecrets(content, values) {
  const counts = [];
  for (const { name, forms } of values) {
    let count = 0;
    for (const form of forms) {
      const needle = Buffer.isBuffer(content) ? Buffer.from(form) : form;
      for (let at = content.indexOf(needle); at !== -1; at = content.indexOf(needle, at + needle.length)) count += 1;
    }
    if (count > 0) counts.push({ name, count });
  }
  return counts;
}
