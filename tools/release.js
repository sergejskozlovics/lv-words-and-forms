#!/usr/bin/env node
/**
 * Makes dictionary_m<data model version>.sqlite from lv-words/ and the folders of forms and translations beside it,
 * and publishes it as a release on GitHub, with the date and time (to the minute) as the version.
 *
 * It may be run from any folder. The released database and its diff are kept in previous-release/ at
 * the root of this repository (not in the current folder). The released database is there The next release also has the SQL that turns
 * it into the new one; once that release is uploaded, the new database takes its place (whatever was
 * released of it).
 * A dry run makes and checks the SQL, but keeps nothing.
 *
 *   tools/release.js                   build and publish the database and the diff
 *   tools/release.js --release=db      publish only the whole database
 *   tools/release.js --release=diff    publish only the diff; "latest" stays at the last release with a database
 *   tools/release.js --release=both    the same as without --release
 *   tools/release.js --dry-run         build only; nothing is sent
 *   tools/release.js --include=all     do not ask which folders to take; also "none", or names separated by commas
 *
 * lv-words is always taken; the script lists lv-forms, <language>-forms and lv2* folders and asks which to add.
 *
 * Needs Node.js 22.13 or newer, curl and "npm install". The database is made by db/import-db.js.
 * The GitHub token is taken from GITHUB_TOKEN, or else from what git uses to push.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chosenFolders, optionalFolders, WORDS } from './db/folders.js';
import { dataRevision } from './db/rows.js';
import { writeDiff } from './db-diff.js';

const tools = fileURLToPath(new URL('.', import.meta.url));
const root = join(tools, '..'); // of the repository; nothing depends on the current folder
const API = process.env.GITHUB_API ?? 'https://api.github.com';
const kept = join(root, 'previous-release');
const KEPT_NAME = /^dictionary_(\d{4}-\d\d-\d\d_\d\d-\d\d)_m(\d+)\.sqlite$/;
// an unknown argument is an error: a mistyped --dry-run must not publish
const { values: options } = parseArgs({
  options: { 'dry-run': { type: 'boolean', default: false }, release: { type: 'string', default: 'both' }, include: { type: 'string' } },
});
const dryRun = options['dry-run'];
const what = options.release;

// a status of tens of thousands of changed files is longer than the default buffer of 1 MB
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim();

/** "owner/name" of the origin on GitHub. */
function repository() {
  const found = git('remote', 'get-url', 'origin').match(/github\.com[:/](.+?)(\.git)?$/);
  if (!found) throw new Error('origin is not a repository on GitHub');
  return found[1];
}

/** The folders to put into the database beside lv-words: those of --include, or those the user picks. */
async function chooseFolders() {
  const folders = optionalFolders(root);
  if (options.include !== undefined) return chosenFolders(options.include, folders);
  if (!process.stdin.isTTY) throw new Error('there is no terminal to ask which folders to include; use --include');
  console.log(`\n${WORDS} is always included. The other folders:`);
  folders.forEach((folder, i) => console.log(`  ${i + 1}. ${folder}`));
  const reader = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      const answer = await reader.question('Which to include? (numbers or names; Enter for all; "none"): ');
      try {
        const chosen = chosenFolders(answer, folders);
        console.log(`included: ${[WORDS, ...chosen].join(', ')}\n`);
        return chosen;
      } catch (error) {
        console.log(error.message);
      }
    }
  } finally {
    reader.close();
  }
}

/** The release is tagged at the last commit, so the data must be what that commit has. */
function checkCommitted(included) {
  const changed = git('status', '--porcelain', '--untracked-files=all', '--', WORDS, ...included, 'source-links.yaml');
  if (changed) {
    const count = changed.split('\n').length;
    throw new Error(`${count} files of the words, forms or translations have uncommitted changes; commit and push them first`);
  }
  git('fetch', '--quiet', 'origin');
  if (!git('branch', '--remotes', '--contains', 'HEAD')) throw new Error('the last commit is not pushed; run "git push" first');
  return git('rev-parse', 'HEAD');
}

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  const answer = execFileSync('git', ['credential', 'fill'], { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8', cwd: root });
  const password = answer.match(/^password=(.*)$/m)?.[1];
  if (!password) throw new Error('git has no token for github.com; set GITHUB_TOKEN');
  return password;
}

async function github(key, method, url, body) {
  const send = () =>
    fetch(url.startsWith('http') ? url : `${API}${url}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' },
      body: body && JSON.stringify(body),
    });
  let response;
  for (let left = 3; !response; left--) {
    try {
      response = await send();
    } catch (error) {
      // a second POST could make a second release; the other calls may be repeated
      if (method === 'POST' || !left) throw new Error(`GitHub: ${method} ${url}: ${error.cause?.message ?? error.message}`);
      await new Promise((done) => setTimeout(done, 2000));
    }
  }
  const text = await response.text();
  if (!response.ok) throw new Error(`GitHub: ${method} ${url}: ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

/** curl sends the file as it reads it; the token goes to it through its input, not its arguments. */
async function upload(key, url, file) {
  // not spawnSync: while it waits, Node does not see that GitHub closes the connection it keeps
  const curl = spawn(
    'curl',
    ['--progress-bar', '--fail-with-body', '-X', 'POST', '-H', '@-', '--upload-file', file, url],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  let answer = '';
  curl.stdout.setEncoding('utf8').on('data', (text) => (answer += text));
  curl.stdin.end(`Authorization: Bearer ${key}\nContent-Type: application/octet-stream\nContent-Length: ${statSync(file).size}\n`);
  const [status] = await once(curl, 'close');
  if (status !== 0) throw new Error(`the upload failed: ${answer.slice(0, 300)}`);
}

function build(file, revision, included) {
  const script = join(tools, 'db', 'import-db.js');
  const args = [script, join(root, 'lv-words'), join(root, 'lv-forms'), '--sqlite', file, '--revision', revision, '--include', included.join(',') || 'none', '--yes'];
  if (spawnSync(process.execPath, args, { stdio: 'inherit' }).status !== 0) throw new Error('the database was not made');
}

/** The name of the released database; "m" is the version of the data model. */
const databaseName = (model) => `dictionary_m${model}.sqlite`;

function modelVersion(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return db.prepare('SELECT model_version FROM ModelVersion').get().model_version;
  } finally {
    db.close();
  }
}

/** The database of the last release, if one is kept: { version, model, file }. */
function previousRelease() {
  if (!existsSync(kept)) return null;
  const name = readdirSync(kept).filter((item) => KEPT_NAME.test(item)).sort().at(-1);
  if (!name) return null;
  const [, version, model] = name.match(KEPT_NAME);
  return { version, model: Number(model), file: join(kept, name) };
}

/**
 * Puts the new database, and the diff that leads to it, in the place of the previous ones, which are
 * removed only after that.
 */
function keep(file, tag, model, diff) {
  mkdirSync(kept, { recursive: true });
  const target = join(kept, `dictionary_${tag}_m${model}.sqlite`);
  copyFileSync(file, `${target}.partial`);
  renameSync(`${target}.partial`, target);
  if (diff) copyFileSync(diff.file, join(kept, diff.name));
  for (const name of readdirSync(kept)) {
    const old = KEPT_NAME.test(name) ? join(kept, name) !== target : /^dictionary_.*\.sql$/.test(name) && name !== diff?.name;
    if (old) rmSync(join(kept, name));
  }
}

const megabytes = (file) => `${(statSync(file).size / 1e6).toFixed(statSync(file).size < 1e7 ? 2 : 0)} MB`;

/** The "Support this work" section of README.md, for the page of the release. */
function about(repo, commit) {
  const section = readFileSync(join(root, 'README.md'), 'utf8').match(/^## [^\n]*Support this work[\s\S]*?(?=^## |(?![\s\S]))/m)?.[0];
  if (!section) throw new Error('README.md has no "Support this work" section');
  // a relative link would lead nowhere from the page of a release
  return section.trim().replace(/\]\((?!https?:|#)/g, `](https://github.com/${repo}/blob/${commit}/`);
}

const notes = (repo, commit, name, diff, included) =>
  `${what === 'diff' ? (diff?.name ?? 'The diff') : name} made from ${[WORDS, ...included].join(', ')} of commit ${commit.slice(0, 9)}.\n\n` +
  (diff ? `${diff.name} turns the ${name} of revision ${diff.from} into revision ${diff.to}:\n\n    sqlite3 -bail ${name} < ${diff.name}\n\n` : '') +
  `${about(repo, commit)}\n\n` +
  'The file joins data under several licences; its table Source says which, and source_ids say what is from where. ' +
  'Many forms are from Tēzaurs.lv and Wiktionary (CC BY-SA 4.0); some Livonian translations are CC BY-NC-SA 4.0, ' +
  'not for commercial use. Who shares this file must credit the sources and follow their licences.';

async function main() {
  if (!['db', 'diff', 'both'].includes(what)) throw new Error('--release must be db, diff or both');
  const repo = repository();
  const included = await chooseFolders();
  const commit = dryRun ? git('rev-parse', 'HEAD') : checkCommitted(included);
  const key = dryRun ? '' : token();
  const tag = dataRevision(); // the name of the release and the revision of the data
  const previous = previousRelease();
  if (previous?.version === tag) throw new Error(`there already is a release ${tag}; wait a minute`);
  if (what === 'diff' && !previous) throw new Error(`there is no previous database in ${kept}, so there is no diff to release`);
  notes(repo, commit, '', null, included); // before the long build, so that a fault in README.md shows at once
  const folder = mkdtempSync(join(tmpdir(), 'dictionary-'));
  try {
    const file = join(folder, 'dictionary.sqlite');
    build(file, tag, included);
    const model = modelVersion(file);
    const NAME = databaseName(model);
    // a diff changes rows only, so there is none between two versions of the data model
    const comparable = previous?.model === model;
    if (what === 'diff' && !comparable) {
      throw new Error(`the data model is now m${model}, not m${previous.model}; use --release=db`);
    }

    let diff = null;
    if (comparable && what !== 'db') {
      const name = `dictionary_${previous.version}_to_${tag}_m${model}.sql`;
      console.log(`comparing with ${previous.version} ...`);
      const made = writeDiff(previous.file, file, join(folder, name), join(folder, 'work.sqlite'));
      if (made) diff = { name, from: previous.version, to: tag, file: join(folder, name) };
      else throw new Error(`the tables differ from the previous release, but the data model is still m${model}; increment MODEL_VERSION`);
    } else if (what !== 'db') {
      console.log(`no previous database with data model m${model} is kept here, so there is no diff this time`);
    }
    const assets = [...(what === 'diff' ? [] : [{ name: NAME, file }]), ...(diff ? [diff] : [])];
    const body = notes(repo, commit, NAME, diff, included);
    if (dryRun) {
      const list = assets.map((asset) => `${asset.name} (${megabytes(asset.file)})`).join(' and ');
      return console.log(`\n${body}\n\ndry run: ${list} would be released as ${tag} on ${repo}`);
    }

    // a draft until the file is there, so that "latest" never points at a release without it
    const release = await github(key, 'POST', `/repos/${repo}/releases`, {
      tag_name: tag,
      target_commitish: commit,
      name: tag,
      draft: true,
      body,
    });
    try {
      for (const asset of assets) {
        console.log(`uploading ${asset.name} (${megabytes(asset.file)}) ...`);
        await upload(key, `${release.upload_url.replace(/\{.*$/, '')}?name=${asset.name}`, asset.file);
      }
    } catch (error) {
      await github(key, 'DELETE', `/repos/${repo}/releases/${release.id}`).catch(() => {});
      throw error;
    }
    try {
      await github(key, 'PATCH', `/repos/${repo}/releases/${release.id}`, { draft: false, make_latest: what === 'diff' ? 'false' : 'true' });
    } catch (error) {
      // the files are there, so the draft is kept rather than uploaded once more
      keep(file, tag, model, diff);
      throw new Error(`${error.message}\nThe files are uploaded. Publish the draft ${tag} at https://github.com/${repo}/releases`);
    }
    keep(file, tag, model, diff);
    console.log(`\nreleased ${tag}`);
    console.log(`kept in ${kept}`);
    if (what !== 'diff') {
      console.log(`this version:   https://github.com/${repo}/releases/download/${tag}/${NAME}`);
      console.log(`always newest:  https://github.com/${repo}/releases/latest/download/${NAME}`);
    }
    if (diff) console.log(`diff:           https://github.com/${repo}/releases/download/${tag}/${diff.name}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
