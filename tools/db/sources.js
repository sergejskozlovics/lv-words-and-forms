/**
 * The `sources` of files become rows of Source, and the ids of those rows go where the data is.
 */
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

/** "CC BY-SA 4.0" -> the page of the licence at Creative Commons, or null. */
export function licenceUrl(licence) {
  if (/^CC0\b/.test(licence)) return 'https://creativecommons.org/publicdomain/zero/1.0/';
  const found = licence.match(/^CC (BY(?:-NC)?(?:-SA|-ND)?) (\d\.\d)$/);
  return found ? `https://creativecommons.org/licenses/${found[1].toLowerCase()}/${found[2]}/` : null;
}

export class Sources {
  /** @param {string} links  source-links.yaml; it need not exist */
  constructor(links) {
    this.links = existsSync(links) ? parse(readFileSync(links, 'utf8')) : {};
    this.rows = [];
    this.ids = new Map();
  }

  /** The id of one item of `sources`. */
  id(source, path) {
    const name = String(source?.long_name ?? '');
    const licence = String(source?.licence ?? '');
    if (!name || !licence) throw new Error(`${path}: a source needs a "long_name" and a "licence"`);
    const shown = this.links[name] ?? {};
    const row = {
      long_name: name,
      short_name: String(source.short_name ?? name),
      url: shown.url ?? source.url ?? null,
      licence,
      licence_url: source.licence_url ?? shown.licence_url ?? licenceUrl(licence),
    };
    const key = JSON.stringify(row);
    if (!this.ids.has(key)) {
      this.rows.push({ id: this.rows.length + 1, ...row });
      this.ids.set(key, this.rows.length);
    }
    return this.ids.get(key);
  }

  /** All the sources of a file: ids, or null. */
  ofFile(data, path) {
    const ids = [...new Set((data.sources ?? []).map((source) => this.id(source, path)))];
    return ids.length ? ids : null;
  }

  /**
   * For one piece of a file, named in a `for` by `text`: the sources that name it, and if none does,
   * those without `for`, which have all the rest.
   */
  of(data, text, path) {
    const all = data.sources ?? [];
    const names = (source) => [source.for ?? []].flat().map(String);
    let found = all.filter((source) => names(source).includes(text));
    if (!found.length) found = all.filter((source) => source.for === undefined);
    const ids = [...new Set(found.map((source) => this.id(source, path)))];
    return ids.length ? ids : null;
  }
}
