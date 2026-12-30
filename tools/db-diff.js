/**
 * Writes the SQL that turns the previous revision of dictionary.sqlite into the new one.
 *
 * The statements are run on a copy of the previous database as they are written, and the copy is
 * then compared with the new database row by row, so a diff that is returned does work.
 *
 * Adding one word moves the numbers (ids, positions) of very many rows. Such rows are not written
 * out again: each run of rows that move by the same amount is one UPDATE.
 */
import { closeSync, copyFileSync, openSync, rmSync, writeSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const SEARCH = 'MentionFullSearch';
/** Tables whose rows are known by a text id; all other tables have a number for an id. */
const NAMED = ['InflectionData', 'WordEntry'];

const schema = (db, name) =>
  db
    .prepare(`SELECT sql FROM ${name}.sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type, name`)
    .all()
    .map((row) => row.sql)
    .join(';\n');

/** The statement that fills the full-text index, taken from how import-db.js fills it. */
const FILL = `INSERT INTO ${SEARCH}(rowid, search_text, tags) SELECT id, search_text, 'l' || language || ' k' || kind || ' v' || is_vulgar FROM Mention WHERE kind <> 'form';`;

/**
 * @returns {{ statements: number } | null} null when the tables themselves have changed, so that
 *   there is nothing a diff of rows could do; no file is left then.
 */
export function writeDiff(previous, next, sqlFile, work) {
  copyFileSync(previous, work);
  const db = new DatabaseSync(work, { enableForeignKeyConstraints: false });
  let out;
  try {
    db.prepare('ATTACH ? AS n').run(next);
    if (schema(db, 'main') !== schema(db, 'n')) return null;

    out = openSync(sqlFile, 'w');
    let statements = 0;
    const emit = (sql) => {
      writeSync(out, `${sql}\n`);
      db.exec(sql);
      statements++;
    };
    /** Each row of the query is one statement, in its column "s". */
    const emitAll = (query) => {
      for (const { s } of db.prepare(query).iterate()) emit(s);
    };

    const tables = db
      .prepare("SELECT name FROM n.sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE ? ORDER BY name")
      .all(`${SEARCH}%`)
      .map((row) => row.name);
    const columns = (table) => db.prepare('SELECT name FROM pragma_table_info(?)').all(table).map((row) => row.name);

    /**
     * Moves the values of a number column as temp.move says (old -> new). They pass through
     * negative numbers, so that no row runs into one that has not moved yet.
     */
    const shift = (table, column) => {
      const runs = db.prepare(
        `SELECT min(old) AS first, max(old) AS last, new - old AS delta
         FROM (SELECT old, new, old - row_number() OVER (PARTITION BY new - old ORDER BY old) AS run
               FROM temp.move WHERE new <> old)
         GROUP BY new - old, run ORDER BY first`,
      ).all();
      for (const { first, last, delta } of runs) {
        emit(`UPDATE ${table} SET ${column} = -(${column} + ${delta}) - 1 WHERE ${column} BETWEEN ${first} AND ${last};`);
      }
      if (runs.length) emit(`UPDATE ${table} SET ${column} = -${column} - 1 WHERE ${column} < 0;`);
    };

    emit('BEGIN;');
    for (const table of tables) {
      const all = columns(table);
      const rest = all.filter((name) => name !== 'id');
      const values = (names) => names.map((name) => `quote(${name})`).join(` || ', ' || `);

      if (!NAMED.includes(table)) {
        // rows are the same row when all but the id is the same; equal rows are paired in id order
        for (const [name, from] of [['old', 'main'], ['new', 'n']]) {
          db.exec(`
            DROP TABLE IF EXISTS temp.${name};
            CREATE TABLE temp.${name} AS SELECT id, k, row_number() OVER (PARTITION BY k ORDER BY id) AS nr
              FROM (SELECT id, ${values(rest)} AS k FROM ${from}.${table});
            CREATE INDEX temp.${name}_key ON ${name}(k, nr);
            CREATE INDEX temp.${name}_id ON ${name}(id);`);
        }
        db.exec(`
          DROP TABLE IF EXISTS temp.move;
          CREATE TABLE temp.move AS SELECT o.id AS old, w.id AS new FROM temp.old o JOIN temp.new w ON w.k = o.k AND w.nr = o.nr;
          CREATE INDEX temp.move_old ON move(old);
          CREATE INDEX temp.move_new ON move(new);`);
        emitAll(`SELECT 'DELETE FROM ${table} WHERE id = ' || id || ';' AS s FROM temp.old
                 WHERE id NOT IN (SELECT old FROM temp.move) ORDER BY id`);
        shift(table, 'id');
        emitAll(`SELECT 'INSERT INTO ${table} (id, ${rest.join(', ')}) VALUES (' || id || ', ' || k || ');' AS s FROM temp.new
                 WHERE id NOT IN (SELECT new FROM temp.move) ORDER BY id`);
        continue;
      }

      const compared = rest.filter((name) => name !== 'position');
      db.exec(`
        DROP TABLE IF EXISTS temp.gone;
        CREATE TABLE temp.gone AS SELECT id FROM main.${table} WHERE id NOT IN (SELECT id FROM n.${table});
        DROP TABLE IF EXISTS temp.added;
        CREATE TABLE temp.added AS SELECT id FROM n.${table} WHERE id NOT IN (SELECT id FROM main.${table});
        DROP TABLE IF EXISTS temp.changed;
        CREATE TABLE temp.changed AS SELECT w.id FROM n.${table} w JOIN main.${table} o ON o.id = w.id
          WHERE ${compared.map((name) => `w.${name} IS NOT o.${name}`).join(' OR ')};`);
      emitAll(`SELECT 'DELETE FROM ${table} WHERE id = ' || quote(id) || ';' AS s FROM temp.gone ORDER BY id`);
      emitAll(`SELECT 'UPDATE ${table} SET ' || ${compared.map((name) => `'${name} = ' || quote(${name})`).join(` || ', ' || `)}
               || ' WHERE id = ' || quote(id) || ';' AS s FROM n.${table} WHERE id IN (SELECT id FROM temp.changed) ORDER BY id`);
      if (all.includes('position')) {
        db.exec(`
          DROP TABLE IF EXISTS temp.move;
          CREATE TABLE temp.move AS SELECT o.position AS old, w.position AS new FROM main.${table} o JOIN n.${table} w ON w.id = o.id;`);
        shift(table, 'position');
      }
      emitAll(`SELECT 'INSERT INTO ${table} (${all.join(', ')}) VALUES (' || ${values(all)} || ');' AS s
               FROM n.${table} WHERE id IN (SELECT id FROM temp.added) ORDER BY id`);
    }

    // the full-text index keeps no copy of the text, so it is made again from the new rows
    emit(`INSERT INTO ${SEARCH}(${SEARCH}) VALUES ('delete-all');`);
    emit(FILL);
    emit('ANALYZE main;');
    emit('COMMIT;');

    for (const table of tables) {
      const { count } = db
        .prepare(
          `SELECT (SELECT count(*) FROM (SELECT * FROM main.${table} EXCEPT SELECT * FROM n.${table}))
                + (SELECT count(*) FROM (SELECT * FROM n.${table} EXCEPT SELECT * FROM main.${table})) AS count`,
        )
        .get();
      if (count) throw new Error(`the diff is wrong: ${count} rows of ${table} differ from the new database`);
    }
    return { statements };
  } catch (error) {
    rmSync(sqlFile, { force: true });
    throw error;
  } finally {
    if (out !== undefined) closeSync(out);
    db.close();
    rmSync(work, { force: true });
  }
}
