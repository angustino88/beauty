/**
 * A sentence-case label as it reads inside a sentence: "Serial number" gives "serial number",
 * while acronyms such as "IP address" or "SKU" keep their capitals. Used for prompts like
 * `Enter ${midSentence(label)}`.
 */
export function midSentence(label: string): string {
  const [first = '', ...rest] = label.split(' ');
  const isAcronym = first.length > 1 && first.slice(1) !== first.slice(1).toLowerCase();
  const head = isAcronym ? first : first.charAt(0).toLowerCase() + first.slice(1);
  return [head, ...rest].join(' ');
}
