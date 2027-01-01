/**
 * Stores lv-words and lv-forms in a SQLite file with the model of ../../data-model-sql.md. An existing
 * file is replaced as a whole.
 *
 *   node tools/db/import-db.js <lv-words> <lv-forms> [--sqlite <file>] [--revision <text>] [--include <folders>] [--yes]
 *
 * The folders beside <lv-words> are read too: <language>-forms and lv2<language>-translations.
 * --include names those to take, and lv-forms, separated by commas, or "none"; by default all.
 * --revision is stored as ModelVersion.data_revision; by default it is the time of the import.
 * The file is asked for if it is not given. --yes does not ask before removing tables.
 */
import { statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { chosenFolders, optionalFolders } from './folders.js';
import { dataRevision, readData } from './rows.js';

const USAGE = 'Usage: node tools/db/import-db.js <lv-words> <lv-forms> [--sqlite <file>] [--revision <text>] [--include <folders>] [--yes]';

/** One line typed by the user. */
function ask(question) {
  if (!process.stdin.isTTY) throw new Error(`Cannot ask "${question.trim()}" without a terminal.\n${USAGE}`);
  const reader = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((done, fail) => {
    reader.on('SIGINT', () => fail(new Error('Cancelled')));
    reader.question(question, (answer) => {
      reader.close();
      done(answer.trim());
    });
  });
}

async function confirm(what, names, yes) {
  if (!names.length || yes) return;
  console.log(`\n${what} has these tables, which will be REMOVED with all their rows:\n  ${names.join(', ')}`);
  if ((await ask('Type "yes" to continue: ')) !== 'yes') throw new Error('Cancelled; nothing was changed');
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      sqlite: { type: 'string' },
      revision: { type: 'string' },
      include: { type: 'string' },
      yes: { type: 'boolean', default: false },
    },
  });
  if (positionals.length !== 2) throw new Error(USAGE);
  for (const folder of positionals) {
    if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`No folder ${folder}\n${USAGE}`);
  }

  const sqlite = values.sqlite || (await ask('SQLite file: '));
  if (!sqlite) throw new Error(USAGE);

  const log = (message) => console.log(message);
  const read = () => {
    log('reading the words ...');
    const include = values.include === undefined ? null : chosenFolders(values.include, optionalFolders(dirname(resolve(positionals[0]))));
    const data = readData(...positionals, include);
    for (const warning of data.warnings) console.warn(`warning: ${warning}`);
    log(`${data.counts.words} words, ${data.counts.forms} forms files`);
    return data;
  };

  const started = Date.now();
  const { existingTables, writeSqlite } = await import('./sqlite.js');
  const file = resolve(sqlite);
  const tables = existingTables(file).filter((name) => !name.startsWith('MentionFullSearch_') && !name.startsWith('sqlite_'));
  await confirm(file, tables, values.yes);
  const counts = writeSqlite(file, read(), values.revision || dataRevision(), log);
  log(`\nwritten ${file}`);

  for (const [table, count] of Object.entries(counts)) log(`  ${table}: ${count}`);
  log(`in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
