const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Short id for notes and reminders. Not a secret. */
export function makeId(): string {
  let id = '';
  for (let i = 0; i < 6; i += 1) id += ALPHABET[Math.floor(Math.random() * ALPHABET.length)] ?? 'x';
  return id;
}
