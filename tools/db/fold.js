/** Lower-cases and strips diacritics, so that "udens" finds "ūdens". */
export const fold = (text) =>
  String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .trim();

/** Like fold(), but character for character, so positions match the original text. */
export const foldKeepingLength = (text) =>
  Array.from(text.normalize('NFC'), (char) => (char === ' ' ? ' ' : fold(char) || char)).join('');

/**
 * Where the input first occurs in a text, ignoring case, diacritics and stress marks, at the start
 * of a word if it can: `[start, end]` in `text` (NFC), or null.
 */
export function findFolded(text, input) {
  const chars = Array.from(text);
  const places = chars.map((_, i) => i).filter((i) => !/\p{M}/u.test(chars[i])); // all but the marks
  const folded = foldKeepingLength(places.map((i) => chars[i]).join(''));
  const wanted = fold(input);

  const atWordStart = ` ${folded}`.indexOf(` ${wanted}`);
  const start = atWordStart >= 0 ? atWordStart : folded.indexOf(wanted);
  if (!wanted || start < 0) return null;

  // up to the next letter, so that a mark on the last one belongs to the match
  const end = places[start + Array.from(wanted).length] ?? chars.length;
  return [chars.slice(0, places[start]).join('').length, chars.slice(0, end).join('').length];
}
