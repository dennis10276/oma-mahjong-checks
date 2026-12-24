/* Which test files may run in the public checks repo, and which stay with the private source
   (the owner, 2026-12-20: tests on GitHub's free machines, the source locked).

   The checks repo holds only what a browser gets anyway: the shrunk game (www), the dashboard (site) and the test
   scripts. A test file is PRIVATE when it reads anything else (tools, server code, database rules, the website
   builder, the Android source, notes, the release script, the workflows), or when it says so itself with a line
   `checks: private` and the reason (for a file that reads the game's source text, which the shrunk game no longer has).
   So is a test that names a game file marked `rule: not public` (a rule of the owner that players may not read about).
   Private files run with the private source (TEST_SET=private); the others in the checks repo (TEST_SET=public). */
'use strict';
const fs = require('fs'), path = require('path');

const LOCKED = ['tools', 'analysis', 'firebase', 'functions', 'website', 'android', 'ios'];
const DIR = LOCKED.join('|');
const SEP = String.raw`(?:/|\\\\)`;
const QUOTE = "['\"`]";
const READS_LOCKED = [
  // Path literals rooted at source/ or relative to a test. Keep matching even if used by a helper.
  new RegExp(String.raw`\.{1,2}${SEP}(?:${DIR})(?=${SEP}|${QUOTE})`),
  new RegExp(String.raw`${QUOTE}(?:(?:\.\.${SEP})?source${SEP})?(?:${DIR})(?=${SEP})`),
  // Standalone directory names only count as path segments in a path constructor.
  new RegExp(String.raw`\b(?:join|resolve)\([^()]*?,\s*${QUOTE}(?:${DIR})${QUOTE}`),
  new RegExp(String.raw`(?:${QUOTE}|${SEP})(?:release\.py|AGENTS\.md|next\.md)(?=${QUOTE})`),
  new RegExp(String.raw`(?:${QUOTE}|${SEP})\.github(?=${SEP}|${QUOTE})`),
];
const SAYS_PRIVATE = /^[ \t/*]*checks: private\b/m;

function isPrivate(text) { return SAYS_PRIVATE.test(text) || READS_LOCKED.some(pattern => pattern.test(text)); }

// the game files with a rule that is not public, and the words that give such a file away: its name and what it exports
const NOT_PUBLIC = /^[ \t/*]*rule: not public\b/m;
function secretFiles(js = path.join(__dirname, '..', 'www', 'js')) {
  return fs.readdirSync(js, { recursive: true }).filter(f => f.endsWith('.js')).map(f => ({ file: path.join(js, f), text: fs.readFileSync(path.join(js, f), 'utf8') }))
    .filter(f => NOT_PUBLIC.test(f.text))
    .map(({ file, text }) => ({ file, words: ['/' + path.basename(file), ...((/module\.exports\s*=\s*\{([^}]*)\}/.exec(text) || [])[1] || '').split(',').map(w => w.split(':')[0].trim()).filter(Boolean)] }));
}

// the test files of a folder, split: { public: [names], private: [names] }
function split(dir = __dirname, secret = secretFiles().flatMap(f => f.words)) {
  const out = { public: [], private: [] };
  for (const f of fs.readdirSync(dir).filter(f => /^t_.*\.js$/.test(f)).sort()) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    out[isPrivate(text) || secret.some(w => text.includes(w)) ? 'private' : 'public'].push(f);
  }
  return out;
}

module.exports = { isPrivate, split, secretFiles, LOCKED };
if (require.main === module) { const s = split(); console.log(`public ${s.public.length}, private ${s.private.length}\nprivate: ${s.private.join(' ')}`); }
