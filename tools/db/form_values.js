// The inflected forms written in an lv-forms file, read without parsing its YAML (for speed).

// Words that the tables put before a form, e.g. "ar māju", "esmu gājis".
const AUXILIARY = /^(ar|lai|esmu|esi|ir|esam|esat|esot|biju|biji|bija|bijām|bijāt|būšu|būsi|būs|būsim|būsiet|būsit|būšot|būtu) /;

/** "ar māju" -> "māju", for the tables and for what a visitor types. */
export const withoutAuxiliary = (form) => form.replace(AUXILIARY, '');

/** @returns {Set<string>} single forms in lower case, without auxiliaries and ** marks */
export function formValues(text) {
  const forms = new Set();
  let heading = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('      - id: ')) heading = line.trim() === '- id: head';
    else if (!heading && line.startsWith('          - ')) {
      const value = line.slice(12).trim().replace(/^"(.*)"$/, '$1').replaceAll('**', '');
      for (const part of value.split(',')) {
        const form = withoutAuxiliary(part.trim().toLowerCase());
        if (form && form !== '-' && form !== '—') forms.add(form);
      }
    }
  }
  return forms;
}
