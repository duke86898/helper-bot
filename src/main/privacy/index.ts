/**
 * Privacy module.
 *
 * HelperBot has no window list and no screen source. This module is the rule, the request classifiers,
 * and the runtime capture guard. It does not import config, and it does not enumerate windows.
 */

export { PRIVACY_RULE } from './rules';
export {
  PRIVATE_REFUSAL,
  SCREEN_REFUSAL,
  isPrivateBrowsingLaunch,
  isScreenCaptureAppName,
  isScreenOrWindowReadRequest,
} from './intents';
export {
  ScreenCaptureForbiddenError,
  hardenAgainstScreenCapture,
  hardenWebContents,
  installProcessGuards,
} from './guard';

import { PRIVACY_RULE } from './rules';
import type { PrivacyDescription } from '../../shared/types';

/** Read-only description for the UI. There is no setter. */
export function describePrivacyRule(): PrivacyDescription {
  return {
    summary: PRIVACY_RULE.summary,
    configurable: false,
    screenViewing: 'forbidden',
    otherAppWindows: 'forbidden',
    privateBrowserWindows: 'forbidden',
  };
}
