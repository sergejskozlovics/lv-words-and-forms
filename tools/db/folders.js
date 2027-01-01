/** The folders of data beside lv-words: forms of a language, and translations into one. */
import { readdirSync } from 'node:fs';

export const FORMS = /^([a-z]{2,3})-forms$/;
export const TRANSLATIONS = /^lv2([a-z]{2,3})-translations$/;

/** Always in the database: without the words there is nothing to add to. */
export const WORDS = 'lv-words';

/** Names of the folders that may be chosen, lv first. */
export function optionalFolders(root) {
  const own = (name) => (name.startsWith('lv-') ? 0 : 1);
  return readdirSync(root, { withFileTypes: true })
    .filter((item) => item.isDirectory() && (FORMS.test(item.name) || TRANSLATIONS.test(item.name)))
    .map((item) => item.name)
    .sort((a, b) => own(a) - own(b) || a.localeCompare(b));
}

/**
 * "2,4", "ltg-forms lv2liv-translations", "all" or nothing (all), "none" -> names of `folders`.
 * Numbers count from 1. Throws on anything else.
 */
export function chosenFolders(answer, folders) {
  const words = answer.trim().split(/[\s,]+/).filter(Boolean);
  if (!words.length || words.join() === 'all') return [...folders];
  if (words.join() === 'none') return [];
  const chosen = words.map((word) => {
    const name = /^\d+$/.test(word) ? folders[Number(word) - 1] : folders.find((folder) => folder === word.replace(/\/$/, ''));
    if (!name) throw new Error(`there is no folder "${word}"`);
    return name;
  });
  return folders.filter((folder) => chosen.includes(folder));
}
