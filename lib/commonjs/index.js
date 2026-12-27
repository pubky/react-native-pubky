"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.PubkyError = void 0;
exports.acquireStorageLock = acquireStorageLock;
exports.auth = auth;
exports.authWithCapabilities = authWithCapabilities;
exports.awaitAuthApproval = awaitAuthApproval;
exports.awaitGrantAuthApproval = awaitGrantAuthApproval;
exports.awaitGrantAuthFlow = awaitGrantAuthFlow;
exports.cancelGrantAuthFlow = cancelGrantAuthFlow;
exports.configureClient = configureClient;
exports.createCustomGrantProof = createCustomGrantProof;
exports.createRecoveryFile = createRecoveryFile;
exports.decryptRecoveryFile = decryptRecoveryFile;
exports.deleteFile = deleteFile;
exports.deleteWithSession = deleteWithSession;
exports.deleteWithStorageLock = deleteWithStorageLock;
exports.deriveGrantEncryptionKey = deriveGrantEncryptionKey;
exports.dispatchAppEnrolled = dispatchAppEnrolled;
exports.dispatchApproveRequest = dispatchApproveRequest;
exports.dispatchEnrolledApps = dispatchEnrolledApps;
exports.dispatchInstallId = dispatchInstallId;
exports.dispatchLabelHolder = dispatchLabelHolder;
exports.dispatchNameApp = dispatchNameApp;
exports.dispatchPending = dispatchPending;
exports.dispatchRefusal = dispatchRefusal;
exports.dispatchRestore = dispatchRestore;
exports.dispatchResume = dispatchResume;
exports.dispatchReviewRequest = dispatchReviewRequest;
exports.dispatchRevokeApp = dispatchRevokeApp;
exports.dispatchTakeOverSigning = dispatchTakeOverSigning;
exports.generateMnemonicPhrase = generateMnemonicPhrase;
exports.generateMnemonicPhraseAndKeypair = generateMnemonicPhraseAndKeypair;
exports.generateSecretKey = generateSecretKey;
exports.get = get;
exports.getAccount = getAccount;
exports.getHomeserver = getHomeserver;
exports.getPublicKeyFromSecretKey = getPublicKeyFromSecretKey;
exports.getSignupToken = getSignupToken;
exports.grantDelegationSupport = grantDelegationSupport;
exports.grantEncryptionKeyScopes = grantEncryptionKeyScopes;
exports.grantSignedApproval = grantSignedApproval;
exports.isDispatchEnrollmentUrl = isDispatchEnrollmentUrl;
exports.list = list;
exports.listGrants = listGrants;
exports.mnemonicPhraseToKeypair = mnemonicPhraseToKeypair;
exports.parseAuthUrl = parseAuthUrl;
exports.parseDeepLink = parseDeepLink;
exports.pollGrantAuthFlow = pollGrantAuthFlow;
exports.publicExists = publicExists;
exports.publicGetBytes = publicGetBytes;
exports.publicList = publicList;
exports.publicStats = publicStats;
exports.publish = publish;
exports.publishHttps = publishHttps;
exports.put = put;
exports.putWithSession = putWithSession;
exports.putWithStorageLock = putWithStorageLock;
exports.refreshStorageLock = refreshStorageLock;
exports.releaseStorageLock = releaseStorageLock;
exports.removeEventListener = removeEventListener;
exports.republishHomeserver = republishHomeserver;
exports.resolve = resolve;
exports.resolveHttps = resolveHttps;
exports.restoreGrantAuthFlow = restoreGrantAuthFlow;
exports.revalidateSession = revalidateSession;
exports.revokeGrant = revokeGrant;
exports.saveGrantAuthFlow = saveGrantAuthFlow;
exports.sessionDelete = sessionDelete;
exports.sessionExists = sessionExists;
exports.sessionGetBytes = sessionGetBytes;
exports.sessionList = sessionList;
exports.sessionPutBytes = sessionPutBytes;
exports.sessionStats = sessionStats;
exports.setEventListener = setEventListener;
exports.signIn = signIn;
exports.signInGrant = signInGrant;
exports.signInGrantBlocking = signInGrantBlocking;
exports.signOut = signOut;
exports.signUp = signUp;
exports.signUpGrant = signUpGrant;
exports.startAuthFlow = startAuthFlow;
exports.startEventStream = startEventStream;
exports.startGrantAuthFlow = startGrantAuthFlow;
exports.startGrantAuthFlowWithConfig = startGrantAuthFlowWithConfig;
exports.stopAllEventStreams = stopAllEventStreams;
exports.stopEventStream = stopEventStream;
exports.switchNetwork = switchNetwork;
exports.validateMnemonicPhrase = validateMnemonicPhrase;
exports.verifyCustomGrantProof = verifyCustomGrantProof;
var _reactNative = require("react-native");
var _result = require("@synonymdev/result");
const LINKING_ERROR = `The package 'react-native-pubky' doesn't seem to be linked. Make sure: \n\n` + _reactNative.Platform.select({
  ios: "- You have run 'pod install'\n",
  default: ''
}) + '- You rebuilt the app after installing the package\n' + '- You are not using Expo Go\n';
const Pubky = _reactNative.NativeModules.Pubky ? _reactNative.NativeModules.Pubky : new Proxy({}, {
  get() {
    throw new Error(LINKING_ERROR);
  }
});
const eventEmitter = new _reactNative.NativeEventEmitter(Pubky);
const nativeErrorMessage = error => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
};
const nativeResultError = res => {
  if (!Array.isArray(res)) return null;
  const isError = String(res[0] ?? '').toLowerCase();
  const payload = typeof res[1] === 'string' ? res[1] : nativeErrorMessage(res[1]);
  if (isError === 'true') return payload;
  return null;
};
const optionalString = value => value === '' ? undefined : value;
class PubkyError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'PubkyError';
    this.kind = details.kind ?? 'unknown';
    this.operation = details.operation;
    this.status = details.status;
    this.transportKind = details.transportKind;
    this.retryAfterSecs = details.retryAfterSecs;
    this.retryable = details.retryable;
    this.expired = details.expired;
    this.limit = details.limit;
    this.response = details.response;
    this.nativeCode = details.nativeCode;
  }
}
exports.PubkyError = PubkyError;
const nativePubkyError = (error, operation) => {
  const nativeCode = typeof error === 'object' && error !== null && 'code' in error ? String(error.code ?? '') : undefined;
  const rawMessage = nativeErrorMessage(error);
  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart >= 0) {
    try {
      const details = JSON.parse(rawMessage.slice(jsonStart));
      return new PubkyError(details.message ?? rawMessage, {
        ...details,
        operation: details.operation ?? operation,
        nativeCode
      });
    } catch {
      // Fall through to the native message if the bridge did not carry JSON.
    }
  }
  return new PubkyError(rawMessage, {
    operation,
    nativeCode
  });
};
const typedResult = async (operation, call) => {
  try {
    return (0, _result.ok)(await call());
  } catch (error) {
    return (0, _result.err)(nativePubkyError(error, operation));
  }
};
async function setEventListener(callback) {
  try {
    await Pubky.setEventListener();
    eventEmitter.addListener('PubkyEvent', (...args) => {
      const eventData = args[0];
      callback(typeof eventData === 'string' ? eventData : nativeErrorMessage(eventData));
    });
    return (0, _result.ok)(undefined);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function removeEventListener() {
  try {
    await Pubky.removeEventListener();
    eventEmitter.removeAllListeners('PubkyEvent');
    return (0, _result.ok)(undefined);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function auth(url, secretKey) {
  try {
    const res = await Pubky.auth(url, secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}

/**
 * Approve only a user-selected subset of an auth request's capabilities.
 *
 * Capabilities use Pubky's comma-separated `scope:actions` format. Native
 * validation rejects any selection that exceeds the original request. Pass an
 * empty string to grant no capabilities, except for `parent_grant` requests,
 * which need at least one capability and at most 4,096 bytes.
 */
async function authWithCapabilities(url, secretKey, approvedCapabilities) {
  try {
    const res = await Pubky.authWithCapabilities(url, secretKey, approvedCapabilities);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}

/** Auth request details for every intent except `parent_grant`. */

/** A holder's request for a parent grant, to sign in apps with child grants. */

async function parseAuthUrl(url) {
  try {
    const res = await Pubky.parseAuthUrl(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    const parsed = JSON.parse(res[1]);
    return (0, _result.ok)(parsed);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function parseDeepLink(url) {
  try {
    const res = await Pubky.parseDeepLink(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    const parsed = JSON.parse(res[1]);
    return (0, _result.ok)(parsed);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function publish(recordName, recordContent, secretKey) {
  try {
    const res = await Pubky.publish(recordName, recordContent, secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function resolve(publicKey) {
  try {
    const res = await Pubky.resolve(publicKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}

/*
Returns the signupToken used in signUp
 */
async function getSignupToken(homeserverPubky, adminPassword) {
  try {
    const res = await Pubky.getSignupToken(homeserverPubky, adminPassword);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function signUp(secretKey, homeserver, signupToken, clientId) {
  return signUpGrant(secretKey, homeserver, signupToken, clientId);
}
async function signUpGrant(secretKey, homeserver, signupToken, clientId) {
  try {
    const res = await Pubky.signUpGrant(secretKey, homeserver, optionalString(signupToken), clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function republishHomeserver(secretKey, homeserver) {
  try {
    const res = await Pubky.republishHomeserver(secretKey, homeserver);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function signIn(secretKey, clientId) {
  return signInGrant(secretKey, clientId);
}
async function signInGrant(secretKey, clientId) {
  try {
    const res = await Pubky.signInGrant(secretKey, clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function signOut(sessionSecret) {
  try {
    const res = await Pubky.signOut(sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
/** Requires a Grant session with root read access. */
async function getAccount(sessionSecret) {
  return typedResult('getAccount', async () => parseNativeJson(await Pubky.getAccount(sessionSecret)));
}
async function listGrants(sessionSecret) {
  return typedResult('listGrants', async () => parseNativeJson(await Pubky.listGrants(sessionSecret)));
}

/** A path a protocol adds to the app's grant, with what it is for. */

/** What the user approves when an app asks to enroll in Pubky Dispatch through Pubky Auth. */

/**
 * Whether a Pubky Auth link carries an app's Pubky Dispatch enrollment request
 * (`x-pubky-dispatch-request` among its query parameters). Matches the native parser: the
 * scheme in any case, parameter names percent-decoded, nothing after `#`.
 */
function isDispatchEnrollmentUrl(authUrl) {
  // The URL parser drops leading and trailing spaces and control characters, and tabs and
  // line breaks anywhere, too.
  const url = authUrl
  // eslint-disable-next-line no-control-regex
  .replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '').replace(/[\t\n\r]/g, '');
  if (!/^pubky(auth|ring):/i.test(url)) return false;
  const [beforeFragment = ''] = url.split('#');
  const query = beforeFragment.split('?').slice(1).join('?');
  return query.split('&').some(pair => {
    const [name = ''] = pair.split('=');
    try {
      return decodeURIComponent(name.replace(/\+/g, ' ')) === 'x-pubky-dispatch-request';
    } catch {
      return false;
    }
  });
}

/** Why the Dispatch signer refused a request, for a message in the user's language. */

/**
 * A saved Dispatch operation is still pending. For `unconfirmed` the grant may
 * already have reached the requesting app. Check that original request. Never
 * send a second grant. Resume leaves an unconfirmed delivery pending.
 * `retry` indicates a network or service interruption. `clock` indicates a
 * clock mismatch. An undelivered approval expires one hour after the user
 * confirmed it on the device clock. A revocation has no deadline.
 */

/**
 * How far `dispatchResume` got with a kept approval:
 * - `completed`: the app's grant went out.
 * - `pending`: it stays kept, and a later call goes on with it.
 * - `unconfirmed`: the app may have its grant, as `DispatchPending` says. Every call within its hour
 *   answers so.
 * - `dropped`: it ended without a grant, and only this call says so. The user signs in from the app
 *   again.
 */

/** An approval that `dispatchResume` found unfinished. */

/** What `dispatchResume` did. */

/** The error of a call, or a text that `dispatchResume` answers in place of one. */

const dispatchMessage = error => typeof error === 'string' ? error : error.message;

/**
 * The Dispatch code an error starts with, and whether it is a refusal or a kept approval. Both
 * bridges pass the native message as is, code first; a code quoted later (a path, a server's
 * reply) doesn't count.
 */
function dispatchCode(error) {
  const match = /^dispatch-(refused|pending)\/([a-z-]+):/.exec(dispatchMessage(error));
  return match ? [match[1], match[2] ?? ''] : undefined;
}

/**
 * The pending reason that an error from a Dispatch call carries, or a text of `DispatchResumed`, if
 * it is one.
 */
function dispatchPending(error) {
  const [kind, code] = dispatchCode(error) ?? [];
  if (kind !== 'pending') return undefined;
  return code === 'retry' || code === 'clock' || code === 'unconfirmed' ? code : undefined;
}

/**
 * The refusal that an error from a Dispatch call carries, or a text of `DispatchResumed`, if it is
 * one.
 */
function dispatchRefusal(error) {
  const [kind, code] = dispatchCode(error) ?? [];
  if (kind !== 'refused') return undefined;
  const known = ['no-dispatch', 'other-pubky', 'outside-paths', 'signature', 'link', 'origin', 'request', 'first-enrollment-changed', 'first-account-present', 'other-signer', 'label-taken', 'account-lost', 'restore', 'store', 'update-required'];
  return known.find(refusal => refusal === code);
}

/**
 * The connected app a `label-taken` refusal names, as `dispatchEnrolledApps` lists it, or
 * `undefined` when this device doesn't know it.
 */
function dispatchLabelHolder(error) {
  // An app chooses its client ID, line breaks included.
  return /^dispatch-refused\/label-taken: ([^]+)$/.exec(dispatchMessage(error))?.[1] ?? undefined;
}

/**
 * Check a Dispatch enrollment request carried by a Pubky Auth URL for the identity `publicKey`
 * and say what approving it grants. Signs and sends nothing, and needs no secret key.
 *
 * `storeDir` is an absolute directory for this device's Dispatch signer, which must stay out of
 * backups: its records open only with `storeKey`, which stays on the device. On iOS this module
 * excludes it; on Android pick a folder under `noBackupFilesDir`, or leave it out of the app's
 * backup rules (or turn backups off).
 * `storeKey` is 64 hex characters, generated once and kept in device-only secure storage. An empty
 * `storeKey` means this device has no signer store yet: the identity isn't enrolled.
 */
async function dispatchReviewRequest(authUrl, publicKey, storeDir, storeKey) {
  return typedResult('dispatchReviewRequest', async () => parseNativeJson(await Pubky.dispatchReviewRequest(authUrl, publicKey, storeDir, storeKey)));
}

/**
 * Approve a Dispatch enrollment request the user confirmed: enroll the identity if needed,
 * sign the approval, hand it to the app, then grant exactly the requested capabilities.
 * `review` is the review of `authUrl` the user confirmed, as `dispatchReviewRequest` gave it:
 * approval refuses a review of another request or identity, a renewal of a certificate other
 * than the one it showed, or a Dispatch other than the one it showed. `storeKey` must not be
 * empty here: generate it before the first approval.
 *
 * `account-lost` says that the Dispatch lost the account: offer `dispatchRestore` with `startAgain`
 * then, which displaces no other device, or `dispatchTakeOverSigning`. The app asks again after that.
 */
async function dispatchApproveRequest(authUrl, secretKey, storeDir, storeKey, review) {
  return typedResult('dispatchApproveRequest', async () => {
    await Pubky.dispatchApproveRequest(authUrl, secretKey, storeDir, storeKey, JSON.stringify(review));
  });
}

/**
 * Finish approvals, revocations, restores and take-overs that were interrupted, and run the
 * Dispatch signer's periodic work. Returns what became of each approval, and whether the other work is
 * done. Call it at start and from time to time.
 *
 * A result alone doesn't say that all went well: read `due` and each approval. For an identity with a
 * `dispatchInstallId`, `due` is `null` only while this install signs for it. An error means that the
 * signer couldn't be opened and nothing changed, with one exception.
 *
 * "the native library doesn't answer in the form this version reads" comes after the native work: that
 * library answers with a count. Approvals may have been delivered or dropped then, and nothing says
 * which. The libraries bundled at present are such ones: until the matching ones are here, every call
 * does its work and then ends with an error.
 *
 * What may clear up has the `dispatchPending` code `retry` or `clock`, also when no approval is kept:
 * call it again later.
 *
 * It doesn't tell when it finished a restore or take-over, and `dispatchApproveRequest` and
 * `dispatchRevokeApp` can finish one too. So save a flag before each `dispatchRestore` and
 * `dispatchTakeOverSigning`. While it is set, call `dispatchRestore` with the saved ID at each start,
 * before this: `reconnect` names the apps to connect again, and `other` says that this install doesn't
 * sign, as after a take-over that was interrupted early. Clear the flag once the user saw that and,
 * after `signing`, the new ID is saved, and also after `none` or a `confirm` that they declined.
 */
async function dispatchResume(secretKey, storeDir, storeKey) {
  return typedResult('dispatchResume', async () => {
    const resumed = parseNativeJson(await Pubky.dispatchResume(secretKey, storeDir, storeKey));
    const {
      approvals,
      due
    } = resumed ?? {};
    // Earlier libraries answer how many approvals they sent, which says nothing about the rest.
    if (!Array.isArray(approvals) || due !== null && typeof due !== 'string') {
      throw new Error("the native library doesn't answer in the form this version reads");
    }
    return {
      approvals,
      due
    };
  });
}

/**
 * The ID of this install's signer for the identity of `secretKey` (hex), or `undefined` as long as
 * this install signed nothing for it, for example after an approval refused with
 * `first-account-present`: then an ID saved before stays. Keep it in device-only secure storage,
 * beside `storeKey`: if the store gets lost, an identity whose `identity.json` names this ID was
 * managed by this install. It is 16 bytes in hex, and `signer` in that file is base64url without
 * padding: compare the bytes.
 *
 * A restore or take-over can give this install a new ID, also when it was interrupted, and any other
 * call may finish it. So read it after every `dispatchApproveRequest`, `dispatchResume`,
 * `dispatchRestore`, `dispatchTakeOverSigning` and `dispatchRevokeApp`. Replace an ID saved before only
 * after a call that succeeded: a restore or take-over that returned `signing`, a revocation that
 * returned `true`, a resume without `due`. After any other call, save the new ID only if there is none
 * yet: `identity.json` may still name the one from before, and `dispatchRestore` needs that one. Sends
 * nothing.
 */
async function dispatchInstallId(secretKey, storeDir, storeKey) {
  return typedResult('dispatchInstallId', async () => (await Pubky.dispatchInstallId(secretKey, storeDir, storeKey)) ?? undefined);
}

/** What `dispatchTakeOverSigning` found or did. */

/** What `dispatchRestore` found or did. */

/**
 * Have this install sign for the identity of `secretKey` again after its signer records were lost,
 * for example by a reinstall. Call it as part of the user's own action, which confirms it: restoring
 * the identity, or signing in with it. It restores only when the identity's Dispatch names
 * `remembered`, the ID `dispatchInstallId` gave before, or this install. `storeKey` must not be
 * empty here: after a reinstall, generate a new one first. `confirmed` is the `survey` of a
 * `confirm` answer the user agreed to.
 *
 * An account that this install signed for and its Dispatch lost is refused with `account-lost`. Pass
 * `startAgain` when the user asks to have this device set up again: then the account starts again, as
 * with `dispatchTakeOverSigning`, and an alarm of the signer is cleared (the refusal `restore`). Unlike
 * that call it never takes the place of another app or device: one that started the account first goes
 * on signing, and the answer is `other`. When that happens during this call, it can fail first, also
 * with the refusal `restore`, and the next one says it.
 *
 * After each call, read `dispatchInstallId`. The ID saved before is replaced only after `signing`.
 * After an interruption or a `dispatchPending` error, call it again: it finishes what it started.
 */
async function dispatchRestore(secretKey, storeDir, storeKey, remembered, confirmed, startAgain = false) {
  return typedResult('dispatchRestore', async () => parseNativeJson(await Pubky.dispatchRestore(secretKey, storeDir, storeKey, remembered ?? null, confirmed ?? null, startAgain)));
}

/**
 * Have this install sign for the identity of `secretKey` in place of the app or device that signs
 * for it now, which stops. Call it only when the user asks for it, never by itself. It goes on and
 * answers like `dispatchRestore`, except that `state` is never `other`.
 *
 * Where the Dispatch lost the account for good, this starts the account again there, also when this
 * install signed for it before. It asks the Dispatch itself, so it is the same call whatever happened,
 * and in an outage, or while the operator of the Dispatch may still bring the account back, it fails
 * with the pending code `retry`. There is no `confirm` for it: every app is cut off until then, and
 * `reconnect` names those that stay so. After an interruption this call or `dispatchResume` finishes
 * it, and it isn't made twice. Only one that can't end any more is replaced by another, as when the
 * Dispatch lost the account once more, or another device started it first. Its apps are connected
 * again then, so the answer is `confirm` before one is cut off.
 */
async function dispatchTakeOverSigning(secretKey, storeDir, storeKey, confirmed) {
  return typedResult('dispatchTakeOverSigning', async () => parseNativeJson(await Pubky.dispatchTakeOverSigning(secretKey, storeDir, storeKey, confirmed ?? null)));
}

/**
 * The client IDs of the apps that approvals on this device enrolled for the identity `publicKey`.
 * They include an app that never used its approval, which `listGrants` doesn't show:
 * `dispatchRevokeApp` disconnects it too. An app whose approval isn't signed yet, or whose
 * revocation is under way, isn't listed. One that left by itself, as when the user unlinked the
 * pubky in it, is listed until the next `dispatchResume`. Needs no secret key; an empty `storeKey`
 * means this device has no signer store yet.
 *
 * Apps that a restore or take-over kept connected are listed too. One without an active Homeserver
 * grant has no known client ID: it is listed as `dispatch-app:<App ID in z-base-32>`, and
 * `dispatchRevokeApp` takes that in place of a client ID, also once the client ID is known.
 * `dispatchNameApp` gives it one, and takes the App ID in hex.
 */
async function dispatchEnrolledApps(publicKey, storeDir, storeKey) {
  return typedResult('dispatchEnrolledApps', () => Pubky.dispatchEnrolledApps(publicKey, storeDir, storeKey));
}

/**
 * Give an app that `dispatchEnrolledApps` lists by its App ID the client ID that you learned from
 * the app itself. `appId` is that App ID as 32 hex characters, and not in the z-base-32 of the list
 * and of `DispatchEnrollmentReview`: decode it, and encode its 16 bytes in hex. The app is listed and
 * revoked by that client ID from then on, together with the client's other apps. Resolves whether the
 * client ID was saved.
 *
 * `false` changes nothing: this device doesn't know the app or knows a client ID for it, or the user
 * is revoking the app or that client ID. Once such a revocation went through, the client ID can be
 * given. Needs no secret key; an empty `storeKey` means this device has no signer store yet.
 */
async function dispatchNameApp(appId, clientId, publicKey, storeDir, storeKey) {
  return typedResult('dispatchNameApp', async () => Boolean(await Pubky.dispatchNameApp(appId, clientId, publicKey, storeDir, storeKey)));
}

/**
 * Whether this device has Dispatch work for the app `clientId` of the identity `publicKey`: an
 * enrollment an approval gave it, an approval kept but not signed yet, or a revocation kept for
 * `dispatchResume`. When true, revoking its access should also call `dispatchRevokeApp`, which
 * revokes or cancels that work. While a restore or take-over is unfinished, or an app is listed by
 * its App ID, it is true for every app, and `dispatchRevokeApp` finds out. Needs no secret key; an
 * empty `storeKey` means this device has no signer store yet.
 */
async function dispatchAppEnrolled(clientId, publicKey, storeDir, storeKey) {
  return typedResult('dispatchAppEnrolled', async () => Boolean(await Pubky.dispatchAppEnrolled(clientId, publicKey, storeDir, storeKey)));
}

/**
 * Revoke at the identity's Dispatch the enrollments an approval on this device gave the app
 * `clientId`, once the user confirmed revoking its access. Resolves whether there was one.
 * `clientId` can be any name `dispatchEnrolledApps` lists, also `dispatch-app:<App ID in z-base-32>`.
 * That form, with the `appId` of a review, revokes a single app also when others have the same client
 * ID, but only once its approval is signed. An approval that is still kept stays, and this resolves
 * `false`: only the client ID cancels it, and revokes the client's other apps too.
 * The decision is kept from the start: the app's App IDs are never approved again, even when
 * this fails. A failure with `dispatchPending` keeps the revocation, and `dispatchResume`
 * finishes it later without telling which app; go on revoking the app's Homeserver access
 * then, since its enrollment is on its way out. After any other error the app can still be enrolled:
 * leave its Homeserver grants alone, and let the user try again. After `other-signer` that can't
 * help on this device: the user revokes the app where the identity is managed.
 */
async function dispatchRevokeApp(clientId, secretKey, storeDir, storeKey) {
  return typedResult('dispatchRevokeApp', async () => Boolean(await Pubky.dispatchRevokeApp(clientId, secretKey, storeDir, storeKey)));
}

/** Revoke a grant. Revoking a `parent` also revokes its children. */
async function revokeGrant(sessionSecret, grantId) {
  try {
    const res = await Pubky.revokeGrant(sessionSecret, grantId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function revalidateSession(sessionSecret) {
  try {
    const res = await Pubky.revalidateSession(sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function get(url) {
  try {
    const res = await Pubky.get(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    // Return the raw response directly
    // It will be either:
    // - Plain text (for UTF-8 content)
    // - "base64:..." (for binary content)
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function put(url, content, secretKey, clientId) {
  try {
    const res = await Pubky.put(url, JSON.stringify(content), secretKey, clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function publishHttps(recordName, target, secretKey) {
  try {
    const res = await Pubky.publishHttps(recordName, target, secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function resolveHttps(publicKey) {
  try {
    const res = await Pubky.resolveHttps(publicKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function list(url) {
  try {
    const res = await Pubky.list(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function deleteFile(url, secretKey, clientId) {
  try {
    const res = await Pubky.deleteFile(url, secretKey, clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function generateSecretKey() {
  try {
    const res = await Pubky.generateSecretKey();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function getPublicKeyFromSecretKey(secretKey) {
  try {
    const res = await Pubky.getPublicKeyFromSecretKey(secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function createRecoveryFile(secretKey, passphrase) {
  try {
    const res = await Pubky.createRecoveryFile(secretKey, passphrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function decryptRecoveryFile(recoveryFile, passphrase) {
  try {
    const res = await Pubky.decryptRecoveryFile(recoveryFile, passphrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function getHomeserver(pubky) {
  try {
    const res = await Pubky.getHomeserver(pubky);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function generateMnemonicPhrase() {
  try {
    const res = await Pubky.generateMnemonicPhrase();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function mnemonicPhraseToKeypair(mnemonicPhrase) {
  try {
    const res = await Pubky.mnemonicPhraseToKeypair(mnemonicPhrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function generateMnemonicPhraseAndKeypair() {
  try {
    const res = await Pubky.generateMnemonicPhraseAndKeypair();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function validateMnemonicPhrase(mnemonicPhrase) {
  try {
    const res = await Pubky.validateMnemonicPhrase(mnemonicPhrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1] === 'true');
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function startAuthFlow(capabilities, clientId) {
  return startGrantAuthFlow(capabilities, clientId);
}
async function startGrantAuthFlow(capabilities, clientId) {
  try {
    const res = await Pubky.startGrantAuthFlow(capabilities, clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function awaitAuthApproval() {
  return awaitGrantAuthApproval();
}
async function awaitGrantAuthApproval() {
  try {
    const res = await Pubky.awaitGrantAuthApproval();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(JSON.parse(res[1]));
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function putWithSession(url, content, sessionSecret) {
  try {
    const res = await Pubky.putWithSession(url, content, sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}
async function deleteWithSession(url, sessionSecret) {
  try {
    const res = await Pubky.deleteWithSession(url, sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return (0, _result.err)(errorMessage);
    }
    return (0, _result.ok)(res[1]);
  } catch (e) {
    return (0, _result.err)(nativeErrorMessage(e));
  }
}

/** Raw bytes cross the React Native bridge as standard padded base64. */

/** UInt64 values are returned as decimal strings to avoid JavaScript precision loss. */

const parseNativeJson = value => JSON.parse(value);
async function configureClient(config) {
  return typedResult('configureClient', async () => {
    await Pubky.configureClient(JSON.stringify({
      useTestnet: false,
      ...config
    }));
  });
}

/**
 * Rebuild the shared native client for the selected Pubky network.
 * Prefer `configureClient` when timeout or transport settings are also needed.
 */
async function switchNetwork(useTestnet) {
  return typedResult('switchNetwork', () => Pubky.switchNetwork(useTestnet));
}
async function publicGetBytes(address) {
  return typedResult('publicGetBytes', () => Pubky.publicGetBytes(address));
}
async function publicExists(address) {
  return typedResult('publicExists', () => Pubky.publicExists(address));
}
async function publicStats(address) {
  return typedResult('publicStats', async () => {
    const value = await Pubky.publicStats(address);
    return value == null ? null : parseNativeJson(value);
  });
}
async function publicList(address, options = {}) {
  return typedResult('publicList', async () => parseNativeJson(await Pubky.publicList(address, JSON.stringify(options))));
}
async function sessionGetBytes(pathOrAddress, sessionSecret) {
  return typedResult('sessionGetBytes', () => Pubky.sessionGetBytes(pathOrAddress, sessionSecret));
}
async function sessionExists(pathOrAddress, sessionSecret) {
  return typedResult('sessionExists', () => Pubky.sessionExists(pathOrAddress, sessionSecret));
}
async function sessionStats(pathOrAddress, sessionSecret) {
  return typedResult('sessionStats', async () => {
    const value = await Pubky.sessionStats(pathOrAddress, sessionSecret);
    return value == null ? null : parseNativeJson(value);
  });
}
async function sessionList(pathOrAddress, sessionSecret, options = {}) {
  return typedResult('sessionList', async () => parseNativeJson(await Pubky.sessionList(pathOrAddress, sessionSecret, JSON.stringify(options))));
}
async function sessionPutBytes(pathOrAddress, content, sessionSecret) {
  return typedResult('sessionPutBytes', async () => {
    await Pubky.sessionPutBytes(pathOrAddress, content, sessionSecret);
  });
}
async function sessionDelete(pathOrAddress, sessionSecret) {
  return typedResult('sessionDelete', async () => {
    await Pubky.sessionDelete(pathOrAddress, sessionSecret);
  });
}
async function startGrantAuthFlowWithConfig(config) {
  return typedResult('startGrantAuthFlowWithConfig', async () => parseNativeJson(await Pubky.startGrantAuthFlowWithConfig(JSON.stringify(config))));
}

/**
 * Save a pending Grant flow while driving it with `pollGrantAuthFlow`.
 * A flow cannot be saved after `awaitGrantAuthFlow` has started waiting.
 */
async function saveGrantAuthFlow() {
  return typedResult('saveGrantAuthFlow', async () => parseNativeJson(await Pubky.saveGrantAuthFlow()));
}
async function restoreGrantAuthFlow(state) {
  return typedResult('restoreGrantAuthFlow', () => Pubky.restoreGrantAuthFlow(JSON.stringify(state)));
}
async function pollGrantAuthFlow() {
  return typedResult('pollGrantAuthFlow', async () => {
    const value = await Pubky.pollGrantAuthFlow();
    return value == null ? null : parseNativeJson(value);
  });
}

/**
 * Wait until the current Grant flow completes.
 * While this call is pending, the flow cannot be saved or cancelled.
 */
async function awaitGrantAuthFlow() {
  return typedResult('awaitGrantAuthFlow', async () => parseNativeJson(await Pubky.awaitGrantAuthFlow()));
}

/**
 * Cancel a pending Grant flow between polling calls.
 * This does not abort an already-pending `awaitGrantAuthFlow` call.
 */
async function cancelGrantAuthFlow() {
  return typedResult('cancelGrantAuthFlow', async () => {
    await Pubky.cancelGrantAuthFlow();
  });
}

/** Create a custom proof locally with a Grant session's proof-of-possession key. */
async function createCustomGrantProof(sessionSecret, data) {
  return typedResult('createCustomGrantProof', async () => parseNativeJson(await Pubky.createCustomGrantProof(sessionSecret, JSON.stringify(data))));
}

/** Verify both signatures and the Grant binding without contacting a homeserver. */
async function verifyCustomGrantProof(proof, clockSkewSeconds = 30) {
  return typedResult('verifyCustomGrantProof', async () => {
    const value = parseNativeJson(await Pubky.verifyCustomGrantProof(JSON.stringify(proof), clockSkewSeconds));
    const {
      dataJson,
      ...verified
    } = value;
    return {
      ...verified,
      data: JSON.parse(dataJson)
    };
  });
}

/**
 * Return scoped encryption-key approvals from a stored Grant credential.
 * `null` means a legacy bare Grant; an empty array means a signed approval with no keys.
 */
async function grantEncryptionKeyScopes(sessionSecret) {
  return typedResult('grantEncryptionKeyScopes', () => Pubky.grantEncryptionKeyScopes(sessionSecret));
}

/** Derive a 32-byte content key, returned as base64, for an approved file path. */
async function deriveGrantEncryptionKey(sessionSecret, path) {
  return typedResult('deriveGrantEncryptionKey', () => Pubky.deriveGrantEncryptionKey(sessionSecret, path));
}
/** Check whether the user's homeserver supports parent and child grants. */
async function grantDelegationSupport(userPublicKey) {
  return typedResult('grantDelegationSupport', () => Pubky.grantDelegationSupport(userPublicKey));
}

/** Return the confidential signed approval embedded in a V2 Grant credential. */
async function grantSignedApproval(sessionSecret) {
  return typedResult('grantSignedApproval', () => Pubky.grantSignedApproval(sessionSecret));
}
async function signInGrantBlocking(secretKey, clientId) {
  return typedResult('signInGrantBlocking', async () => parseNativeJson(await Pubky.signInGrantBlocking(secretKey, clientId)));
}
const storageEventSubscriptions = new Map();
const pendingStreamStops = new Set();
let storageEventSequence = 0;
const removeLocalStorageEventSubscription = subscriptionId => {
  storageEventSubscriptions.get(subscriptionId)?.forEach(item => item.remove());
  storageEventSubscriptions.delete(subscriptionId);
};
async function startEventStream(config, callbacks) {
  const subscriptionId = `pubky-storage-${Date.now()}-${++storageEventSequence}`;
  const subscriptions = [eventEmitter.addListener('PubkyStorageEvent', body => {
    if (body.subscriptionId === subscriptionId && body.event) {
      callbacks.onEvent(body.event);
    }
  }), eventEmitter.addListener('PubkyStorageEventError', body => {
    if (body.subscriptionId !== subscriptionId) return;
    removeLocalStorageEventSubscription(subscriptionId);
    callbacks.onError?.(nativePubkyError(body.message ?? 'Event stream failed', 'startEventStream'));
    Pubky.stopStorageEventStream(subscriptionId).catch(() => undefined);
  }), eventEmitter.addListener('PubkyStorageEventComplete', body => {
    if (body.subscriptionId !== subscriptionId) return;
    removeLocalStorageEventSubscription(subscriptionId);
    callbacks.onComplete?.();
    Pubky.stopStorageEventStream(subscriptionId).catch(() => undefined);
  })];
  storageEventSubscriptions.set(subscriptionId, subscriptions);
  const started = await typedResult('startEventStream', async () => {
    const configJson = JSON.stringify({
      paths: [],
      live: false,
      reverse: false,
      ...config
    });
    const subscription = {
      id: subscriptionId,
      remove: () => stopEventStream(subscriptionId)
    };
    // A native stop-all cancels even streams opened after it was requested.
    if (pendingStreamStops.size) {
      await Promise.all(pendingStreamStops);
      // A later stop-all may have removed this subscription while it waited.
      if (!storageEventSubscriptions.has(subscriptionId)) return subscription;
    }
    await Pubky.startStorageEventStream(configJson, subscriptionId);
    // A stop can remove the listeners before the native stream registers.
    if (!storageEventSubscriptions.has(subscriptionId)) {
      await Pubky.stopStorageEventStream(subscriptionId);
    }
    return subscription;
  });
  if (started.isErr()) {
    removeLocalStorageEventSubscription(subscriptionId);
  }
  return started;
}
async function stopEventStream(subscriptionId) {
  removeLocalStorageEventSubscription(subscriptionId);
  return typedResult('stopEventStream', () => Pubky.stopStorageEventStream(subscriptionId));
}
async function stopAllEventStreams() {
  [...storageEventSubscriptions.keys()].forEach(removeLocalStorageEventSubscription);
  const stopping = typedResult('stopAllEventStreams', () => Pubky.stopAllStorageEventStreams());
  pendingStreamStops.add(stopping);
  try {
    return await stopping;
  } finally {
    pendingStreamStops.delete(stopping);
  }
}
async function acquireStorageLock(pathOrAddress, sessionSecret, timeoutSeconds) {
  return typedResult('acquireStorageLock', async () => parseNativeJson(await Pubky.acquireStorageLock(pathOrAddress, sessionSecret, timeoutSeconds)));
}
async function refreshStorageLock(lockId, timeoutSeconds) {
  return typedResult('refreshStorageLock', async () => parseNativeJson(await Pubky.refreshStorageLock(lockId, timeoutSeconds)));
}
async function putWithStorageLock(lockId, content) {
  return typedResult('putWithStorageLock', async () => {
    await Pubky.putWithStorageLock(lockId, content);
  });
}
async function deleteWithStorageLock(lockId) {
  return typedResult('deleteWithStorageLock', async () => {
    await Pubky.deleteWithStorageLock(lockId);
  });
}

/**
 * Releases a storage lock. The handle is consumed even if the server-side
 * unlock fails, so the same `lockId` cannot be retried. In that case, the
 * server lock can remain active until its timeout expires.
 */
async function releaseStorageLock(lockId) {
  return typedResult('releaseStorageLock', async () => {
    await Pubky.releaseStorageLock(lockId);
  });
}
//# sourceMappingURL=index.js.map