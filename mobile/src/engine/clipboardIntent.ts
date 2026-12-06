/**
 * True when the next command will read the clipboard.
 * Reading is prompted by the phone, so we only refresh before a real read.
 */
export function wantsClipboardRead(input: string): boolean {
  const text = input.trim();
  if (/^(?:clear clipboard|clipboard clear)$/i.test(text)) return false;
  if (/^copy\b/i.test(text)) return false;
  return /^(?:clipboard|clip|paste|show clipboard|what(?:'s| is) (?:on|in) (?:my |the )?clipboard)\b/i.test(text);
}
