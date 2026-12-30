// How a typed text is compared with words and translations; shared by all providers.
import { fold } from './fold.js';

// Words that dictionaries write before a translation but visitors do not type.
const PREFIXES = { en: /^to /, de: /^(der|die|das|sich) / };

/** Words with one of these tags are shown only when the visitor asks for them ("vulgar"). */
const HIDDEN_TAGS = ['vulgar', 'rude'];
export const isVulgar = (word) => word.tags.some((tag) => HIDDEN_TAGS.includes(tag));

/**
 * Lower case, without a leading "to"/article, remarks in parentheses and stress marks; diacritics
 * are kept.
 */
export function exactKey(text, language) {
  const plain = String(text ?? '')
    .normalize('NFC')
    // A stress mark (U+0301) is not part of the spelling; letters such as "ó" are one character here.
    .replace(/\u0301/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.replace(PREFIXES[language] ?? /^$/, '');
}

/** exactKey() without diacritics. */
export const searchKey = (text, language) => fold(exactKey(text, language));

/** " two words " style, so that only whole words (or word beginnings) match. */
export const spaced = (text) => ` ${fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ')} `;
