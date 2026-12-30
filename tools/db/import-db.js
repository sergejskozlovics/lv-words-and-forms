/**
 * Stores lv-words and lv-forms in a database with the model of ../../data-model-sql.md: a SQLite
 * file or a PocketBase server. A SQLite file is replaced as a whole. In PocketBase the new data is
 * uploaded beside the old one, which is served until both are swapped at the end.
 *
 *   node tools/db/import-db.js <lv-words> <lv-forms> [--sqlite <file> | --pocketbase <url>] [--yes]
 *
 * What is not given is asked for. The PocketBase email and password may also be set in
 * PB_EMAIL and PB_PASSWORD. --yes does not ask before removing tables.
 */
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { readData } from './rows.js';

const USAGE = 'Usage: node tools/db/import-db.js <lv-words> <lv-forms> [--sqlite <file> | --pocketbase <url>] [--yes]';

/** One line typed by the user; `hidden` does not show it. */
function ask(question, { hidden = false } = {}) {
  if (!process.stdin.isTTY) throw new Error(`Cannot ask "${question.trim()}" without a terminal.\n${USAGE}`);
  let mute = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!mute) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const reader = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((done, fail) => {
    reader.on('SIGINT', () => fail(new Error('Cancelled')));
    reader.question(question, (answer) => {
      reader.close();
      if (hidden) process.stdout.write('\n');
      done(hidden ? answer : answer.trim());
    });
    mute = hidden;
  });
}

async function confirm(what, names, yes, when = '') {
  if (!names.length || yes) return;
  console.log(`\n${what} has these tables, which will be REMOVED with all their rows${when}:\n  ${names.join(', ')}`);
  if ((await ask('Type "yes" to continue: ')) !== 'yes') throw new Error('Cancelled; nothing was changed');
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      sqlite: { type: 'string' },
      pocketbase: { type: 'string' },
      yes: { type: 'boolean', default: false },
    },
  });
  if (positionals.length !== 2 || (values.sqlite && values.pocketbase)) throw new Error(USAGE);
  for (const folder of positionals) {
    if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`No folder ${folder}\n${USAGE}`);
  }

  let { sqlite, pocketbase } = values;
  if (!sqlite && !pocketbase) {
    const target = await ask('SQLite file or PocketBase URL (a URL begins with http): ');
    if (/^https?:\/\//i.test(target)) pocketbase = target;
    else if (target) sqlite = target;
    else throw new Error(USAGE);
  }

  const log = (message) => console.log(message);
  const read = () => {
    log('reading the words ...');
    const data = readData(...positionals);
    for (const warning of data.warnings) console.warn(`warning: ${warning}`);
    log(`${data.counts.words} words, ${data.counts.forms} forms files`);
    return data;
  };

  const started = Date.now();
  let counts;
  if (sqlite) {
    const { existingTables, writeSqlite } = await import('./sqlite.js');
    const file = resolve(sqlite);
    const tables = existingTables(file).filter((name) => !name.startsWith('MentionFullSearch_') && !name.startsWith('sqlite_'));
    await confirm(file, tables, values.yes);
    counts = writeSqlite(file, read(), log);
    log(`\nwritten ${file}`);
  } else {
    const { connect, existingCollections, writePocketBase } = await import('./pocketbase.js');
    const email = process.env.PB_EMAIL || (await ask('Superuser email: '));
    const password = process.env.PB_PASSWORD || (await ask('Superuser password: ', { hidden: true }));
    if (pocketbase.startsWith('http://') && !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/.test(pocketbase)) {
      console.warn('warning: with http, not https, the password is sent unencrypted');
    }
    const server = await connect(pocketbase, email, password);
    const names = (await existingCollections(server)).map((collection) => collection.name);
    // the data is read first, so that bad data does not leave the server empty
    const data = read();
    await confirm(server.url, names, values.yes, ' once the new data is uploaded');
    counts = await writePocketBase(server, data, { log });
    log(`\nwritten to ${server.url}`);
  }

  for (const [table, count] of Object.entries(counts)) log(`  ${table}: ${count}`);
  log(`in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
