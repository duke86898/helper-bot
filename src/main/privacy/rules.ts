/**
 * HARD RULE — frozen data.
 *
 * HelperBot must NEVER view, capture, record, or read the user's desktop or screen contents,
 * must NEVER read other applications' windows, and must NEVER touch private or incognito browser windows.
 *
 * Nothing here reads a config value, environment variable, or user setting. There is no switch to turn it off.
 */

const deepFreeze = <T>(value: T): T => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
};

/**
 * Phrases that mean "open or drive a private / incognito browser session".
 * Matched against a launch request after http(s) URLs have been removed, so a normal page
 * whose topic is the word itself is not treated as a private window.
 * Deliberately broad for launches: a false positive refuses to open something, a false negative would break the promise.
 */
const PRIVATE_LAUNCH_PATTERNS: readonly RegExp[] = [
  /incognito/,
  /inprivate|in private/,
  /private browsing/,
  /private (window|mode|tab|session)/,
  /--incognito|--inprivate|--private-window|--private-browsing/,
  /navigation privee|navegacion privada|navegacao privada|navigazione privata|privates fenster|privater modus|privat surfen/,
  /modo (anonimo|incognito|privado)|fenetre privee|finestra privata|janela privada|ventana privada|ventana de incognito/,
  /inkognito|incognita/,
  /tor browser/,
  /シークレット|プライベート/,
  /无痕|無痕|隐私|隱私|私密/,
  /시크릿|프라이빗/,
  /инкогнито|приватн/,
];

export const PRIVACY_RULE = deepFreeze({
  id: 'never-view-the-desktop',
  summary:
    'HelperBot never views, captures, records, or reads your screen or other apps’ windows, and never touches private or incognito browser windows. ' +
    'This rule is hard-coded: no setting, environment variable, or API can disable it.',
  configurable: false as const,
  screenViewing: 'forbidden' as const,
  otherAppWindows: 'forbidden' as const,
  privateBrowserWindows: 'forbidden' as const,
  privateLaunchPatterns: PRIVATE_LAUNCH_PATTERNS,
});

export type PrivacyRuleShape = typeof PRIVACY_RULE;
