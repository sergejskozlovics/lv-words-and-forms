#!/usr/bin/env node
/**
 * Makes dictionary.sqlite from lv-words/ and lv-forms/ and publishes it as a release on GitHub,
 * with the date and time as the version.
 *
 *   ./release.js              build and publish
 *   ./release.js --dry-run    build only; nothing is sent
 *
 * Needs Node.js 22.13 or newer, curl, and the application repository next to this one
 * (../vardnica.eu, or set VARDNICA_WEB to its web/ folder). The GitHub token is taken from
 * GITHUB_TOKEN, or else from what git uses to push.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const web = resolve(here, process.env.VARDNICA_WEB ?? '../vardnica.eu/web');
const API = process.env.GITHUB_API ?? 'https://api.github.com';
const NAME = 'dictionary.sqlite';
const dryRun = process.argv.includes('--dry-run');

const git = (...args) => execFileSync('git', ['-C', here, ...args], { encoding: 'utf8' }).trim();

/** "owner/name" of the origin on GitHub. */
function repository() {
  const found = git('remote', 'get-url', 'origin').match(/github\.com[:/](.+?)(\.git)?$/);
  if (!found) throw new Error('origin is not a repository on GitHub');
  return found[1];
}

/** The release is tagged at the last commit, so the data must be what that commit has. */
function checkCommitted() {
  if (git('status', '--porcelain', '--', 'lv-words', 'lv-forms')) {
    throw new Error('there are uncommitted changes in lv-words/ or lv-forms/; commit and push them first');
  }
  git('fetch', '--quiet', 'origin');
  if (!git('branch', '--remotes', '--contains', 'HEAD')) throw new Error('the last commit is not pushed; run "git push" first');
  return git('rev-parse', 'HEAD');
}

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  const answer = execFileSync('git', ['credential', 'fill'], { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8' });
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

function build(file) {
  const script = join(web, 'scripts', 'import-db.js');
  if (!existsSync(script)) throw new Error(`there is no ${script}; check out vardnica.eu next to this repository or set VARDNICA_WEB`);
  const args = [script, join(here, 'lv-words'), join(here, 'lv-forms'), '--sqlite', file, '--yes'];
  if (spawnSync(process.execPath, args, { stdio: 'inherit' }).status !== 0) throw new Error('the database was not made');
}

const two = (number) => String(number).padStart(2, '0');
/** "2026-12-29_04-15-07", local time. */
const version = (d) =>
  `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}`;

/** What README.md says from "Support this work" up to "Releases", for the page of the release. */
function about(repo, commit) {
  const section = readFileSync(join(here, 'README.md'), 'utf8').match(/^## [^\n]*Support this work[\s\S]*?(?=^## )/m)?.[0];
  if (!section) throw new Error('README.md has no "Support this work" section followed by another');
  // a relative link would lead nowhere from the page of a release
  return section.trim().replace(/\]\((?!https?:|#)/g, `](https://github.com/${repo}/blob/${commit}/`);
}

const notes = (repo, commit) =>
  `${NAME} made from lv-words and lv-forms of commit ${commit.slice(0, 9)}.\n\n` +
  `${about(repo, commit)}\n\n` +
  'Many inflected forms are from Tēzaurs.lv (CC BY-SA 4.0); see lv-forms/NOTICE.md. ' +
  'Who shares this file must credit the source and use the same licence.';

async function main() {
  const repo = repository();
  const commit = dryRun ? git('rev-parse', 'HEAD') : checkCommitted();
  const key = dryRun ? '' : token();
  const tag = version(new Date());
  const body = notes(repo, commit); // before the long build, so that a fault in README.md shows at once
  const folder = mkdtempSync(join(tmpdir(), 'dictionary-'));
  try {
    const file = join(folder, NAME);
    build(file);
    const size = `${Math.round(statSync(file).size / 1e6)} MB`;
    if (dryRun) return console.log(`\n${body}\n\ndry run: ${NAME} (${size}) would be released as ${tag} on ${repo}`);

    // a draft until the file is there, so that "latest" never points at a release without it
    const release = await github(key, 'POST', `/repos/${repo}/releases`, {
      tag_name: tag,
      target_commitish: commit,
      name: tag,
      draft: true,
      body,
    });
    try {
      console.log(`uploading ${NAME} (${size}) ...`);
      await upload(key, `${release.upload_url.replace(/\{.*$/, '')}?name=${NAME}`, file);
    } catch (error) {
      await github(key, 'DELETE', `/repos/${repo}/releases/${release.id}`).catch(() => {});
      throw error;
    }
    try {
      await github(key, 'PATCH', `/repos/${repo}/releases/${release.id}`, { draft: false, make_latest: 'true' });
    } catch (error) {
      // the file is there, so the draft is kept rather than uploaded once more
      throw new Error(`${error.message}\nThe file is uploaded. Publish the draft ${tag} at https://github.com/${repo}/releases`);
    }
    console.log(`\nreleased ${tag}`);
    console.log(`this version:   https://github.com/${repo}/releases/download/${tag}/${NAME}`);
    console.log(`always newest:  https://github.com/${repo}/releases/latest/download/${NAME}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
