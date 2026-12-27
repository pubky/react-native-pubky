import { NativeModules, Platform, NativeEventEmitter } from 'react-native';
import { ok, err, type Result } from '@synonymdev/result';

const LINKING_ERROR =
  `The package 'react-native-pubky' doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ ios: "- You have run 'pod install'\n", default: '' }) +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go\n';

const Pubky = NativeModules.Pubky
  ? NativeModules.Pubky
  : new Proxy(
      {},
      {
        get() {
          throw new Error(LINKING_ERROR);
        },
      }
    );

const eventEmitter = new NativeEventEmitter(Pubky);

const nativeErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
};

const nativeResultError = (res: unknown): string | null => {
  if (!Array.isArray(res)) return null;

  const isError = String(res[0] ?? '').toLowerCase();
  const payload =
    typeof res[1] === 'string' ? res[1] : nativeErrorMessage(res[1]);

  if (isError === 'true') return payload;
  return null;
};

const optionalString = (value: string | undefined): string | undefined =>
  value === '' ? undefined : value;

export type PubkyErrorKind =
  | 'transport'
  | 'server'
  | 'validation'
  | 'decodeJson'
  | 'pkarr'
  | 'parse'
  | 'authentication'
  | 'build'
  | 'state'
  | 'credentialRefresh'
  | 'oversized'
  | 'unknown';

export type TransportErrorKind =
  | 'timeout'
  | 'connection'
  | 'tlsVerification'
  | 'body'
  | 'decode'
  | 'invalidRequest'
  | 'other';

export interface PubkyErrorDetails {
  kind?: PubkyErrorKind;
  operation?: string;
  status?: number;
  transportKind?: TransportErrorKind;
  retryAfterSecs?: UInt64String;
  retryable?: boolean;
  expired?: boolean;
  /** `oversized` errors: the byte limit and the response that exceeded it. */
  limit?: UInt64String;
  response?: string;
  nativeCode?: string;
}

export class PubkyError extends Error {
  readonly kind: PubkyErrorKind;
  readonly operation?: string;
  readonly status?: number;
  readonly transportKind?: TransportErrorKind;
  readonly retryAfterSecs?: UInt64String;
  readonly retryable?: boolean;
  readonly expired?: boolean;
  readonly limit?: UInt64String;
  readonly response?: string;
  readonly nativeCode?: string;

  constructor(message: string, details: PubkyErrorDetails = {}) {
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

const nativePubkyError = (error: unknown, operation: string): PubkyError => {
  const nativeCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : undefined;
  const rawMessage = nativeErrorMessage(error);
  const jsonStart = rawMessage.indexOf('{');

  if (jsonStart >= 0) {
    try {
      const details = JSON.parse(
        rawMessage.slice(jsonStart)
      ) as PubkyErrorDetails & { message?: string };
      return new PubkyError(details.message ?? rawMessage, {
        ...details,
        operation: details.operation ?? operation,
        nativeCode,
      });
    } catch {
      // Fall through to the native message if the bridge did not carry JSON.
    }
  }

  return new PubkyError(rawMessage, { operation, nativeCode });
};

const typedResult = async <T,>(
  operation: string,
  call: () => Promise<T>
): Promise<Result<T>> => {
  try {
    return ok(await call());
  } catch (error) {
    return err(nativePubkyError(error, operation));
  }
};

export async function setEventListener(
  callback: (eventData: string) => void
): Promise<Result<void>> {
  try {
    await Pubky.setEventListener();
    eventEmitter.addListener('PubkyEvent', (...args: readonly Object[]) => {
      const eventData = args[0] as unknown;
      callback(
        typeof eventData === 'string'
          ? eventData
          : nativeErrorMessage(eventData)
      );
    });
    return ok(undefined);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function removeEventListener(): Promise<Result<void>> {
  try {
    await Pubky.removeEventListener();
    eventEmitter.removeAllListeners('PubkyEvent');
    return ok(undefined);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function auth(
  url: string,
  secretKey: string
): Promise<Result<string[]>> {
  try {
    const res = await Pubky.auth(url, secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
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
export async function authWithCapabilities(
  url: string,
  secretKey: string,
  approvedCapabilities: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.authWithCapabilities(
      url,
      secretKey,
      approvedCapabilities
    );
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export type Capability = {
  path: string;
  permission: string;
};

type XCallbackDetails = {
  /** x-callback-url source app name. */
  x_source?: string;
  /** x-callback-url success callback. */
  x_success?: string;
  /** x-callback-url error callback. */
  x_error?: string;
  /** x-callback-url cancel callback. */
  x_cancel?: string;
};

/** Auth request details for every intent except `parent_grant`. */
export type PubkyRequestAuthDetails = XCallbackDetails & {
  relay: string;
  capabilities: Capability[];
  /** Legacy relay shared secret. Signed approval links use an HPKE public key. */
  secret?: string;
  /**
   * Auth intent parsed from the deep link host.
   * Legacy `pubkyauth:///?...` URLs parse as "signin". Absent only when
   * running against a pre-0.9.1 native binary.
   */
  kind?: 'signin' | 'signup' | 'signin_grant' | 'signup_grant';
  /** Homeserver public key (bare z-base32) from the `hs` param of signup links. */
  homeserver?: string;
  /** Signup token from the `st` param of signup links. */
  signup_token?: string;
  /** Grant client id from the `cid` param of grant auth links. */
  client_id?: string;
  /** Grant client public key from the `cpk` param of grant auth links. */
  client_public_key?: string;
  /** Account requested by the `spk` param of a `signin_grant` link. */
  expected_signer?: string;
  /** Grant approval payload format parsed from `af`. */
  approval_format?: 'bare_grant' | 'signed_approval_v1';
  /** HPKE recipient public key parsed from `epk`. */
  ephemeral_public_key?: string;
};

/** A holder's request for a parent grant, to sign in apps with child grants. */
export type PubkyParentGrantAuthDetails = XCallbackDetails & {
  kind: 'parent_grant';
  relay: string;
  capabilities: Capability[];
  client_id: string;
  client_public_key: string;
  ephemeral_public_key: string;
  // Lets un-narrowed code keep reading these as undefined.
  secret?: never;
  approval_format?: never;
  homeserver?: never;
  signup_token?: never;
  expected_signer?: never;
};

export type PubkyAuthDetails =
  | PubkyRequestAuthDetails
  | PubkyParentGrantAuthDetails;

type DeepLinkLocation = {
  scheme: 'pubkyauth' | 'pubkyring';
  url: string;
};

export type PubkyDeepLinkDetails =
  | (DeepLinkLocation &
      XCallbackDetails & {
        kind:
          | 'signin'
          | 'signup'
          | 'direct_signup'
          | 'signin_grant'
          | 'signup_grant'
          | 'secret_export';
        relay?: string;
        capabilities?: Capability[];
        secret?: string;
        homeserver?: string;
        signup_token?: string;
        client_id?: string;
        client_public_key?: string;
        expected_signer?: string;
        approval_format?: 'bare_grant' | 'signed_approval_v1';
        ephemeral_public_key?: string;
      })
  | (DeepLinkLocation & PubkyParentGrantAuthDetails);

export async function parseAuthUrl(
  url: string
): Promise<Result<PubkyAuthDetails>> {
  try {
    const res = await Pubky.parseAuthUrl(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    const parsed = JSON.parse(res[1]);
    return ok(parsed);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function parseDeepLink(
  url: string
): Promise<Result<PubkyDeepLinkDetails>> {
  try {
    const res = await Pubky.parseDeepLink(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    const parsed = JSON.parse(res[1]);
    return ok(parsed);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function publish(
  recordName: string,
  recordContent: string,
  secretKey: string
): Promise<Result<string[]>> {
  try {
    const res = await Pubky.publish(recordName, recordContent, secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export interface ITxt {
  cache_flush: boolean;
  class: string;
  name: string;
  rdata: {
    strings: string[];
    type: string;
  };
  ttl: number;
}
export interface IDNSPacket {
  signed_packet: string;
  public_key: string;
  signature: string;
  timestamp: number;
  last_seen: number;
  dns_packet: string;
  records: ITxt[];
}
export async function resolve(publicKey: string): Promise<Result<IDNSPacket>> {
  try {
    const res = await Pubky.resolve(publicKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

/*
Returns the signupToken used in signUp
 */
export async function getSignupToken(
  homeserverPubky: string,
  adminPassword: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.getSignupToken(homeserverPubky, adminPassword);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function signUp(
  secretKey: string,
  homeserver: string,
  signupToken: string | undefined,
  clientId: string
): Promise<Result<SessionInfo>> {
  return signUpGrant(secretKey, homeserver, signupToken, clientId);
}

export async function signUpGrant(
  secretKey: string,
  homeserver: string,
  signupToken: string | undefined,
  clientId: string
): Promise<Result<GrantSessionInfo>> {
  try {
    const res = await Pubky.signUpGrant(
      secretKey,
      homeserver,
      optionalString(signupToken),
      clientId
    );
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function republishHomeserver(
  secretKey: string,
  homeserver: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.republishHomeserver(secretKey, homeserver);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function signIn(
  secretKey: string,
  clientId: string
): Promise<Result<SessionInfo>> {
  return signInGrant(secretKey, clientId);
}

export async function signInGrant(
  secretKey: string,
  clientId: string
): Promise<Result<GrantSessionInfo>> {
  try {
    const res = await Pubky.signInGrant(secretKey, clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function signOut(sessionSecret: string): Promise<Result<string>> {
  try {
    const res = await Pubky.signOut(sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export type StorageQuotaLimit =
  | { kind: 'unlimited' }
  | { kind: 'megabytes'; value: UInt64String };

export type RateQuotaLimit =
  | { kind: 'unlimited' }
  | { kind: 'rate'; value: string };

export interface QuotaLimits {
  storageQuotaMb?: StorageQuotaLimit;
  rateRead?: RateQuotaLimit;
  rateWrite?: RateQuotaLimit;
  rateReadBurst?: number;
  rateWriteBurst?: number;
  /** Omitted means unrestricted. An empty array means read-only. */
  allowedWritePaths?: string[];
}

export interface AccountQuota {
  effective: QuotaLimits &
    Required<Pick<QuotaLimits, 'storageQuotaMb' | 'rateRead' | 'rateWrite'>>;
  overrides: QuotaLimits;
}

export interface AccountInfo {
  pubky: string;
  createdAt: string;
  disabled: boolean;
  usedBytes: UInt64String;
  quota: AccountQuota;
}

/** Requires a Grant session with root read access. */
export async function getAccount(
  sessionSecret: string
): Promise<Result<AccountInfo>> {
  return typedResult('getAccount', async () =>
    parseNativeJson<AccountInfo>(await Pubky.getAccount(sessionSecret))
  );
}

export async function listGrants(
  sessionSecret: string
): Promise<Result<GrantInfo[]>> {
  return typedResult('listGrants', async () =>
    parseNativeJson<GrantInfo[]>(await Pubky.listGrants(sessionSecret))
  );
}

/** A path a protocol adds to the app's grant, with what it is for. */
export interface DispatchGrantPath {
  path: string;
  purpose: string;
}

/** What the user approves when an app asks to enroll in Pubky Dispatch through Pubky Auth. */
export interface DispatchEnrollmentReview {
  /** Which link this is the review of, its relay and secret included: approval takes only this one. */
  request: string;
  /** The identity it was reviewed for: approval takes it only for this one. */
  identity: string;
  /** The App ID, z-base-32. */
  appId: string;
  /** The client ID the app names itself with in the auth request. */
  clientId: string;
  /** The scopes asked for. */
  scopes: string[];
  /** The Dispatch permissions the app's certificate will carry. */
  permissions: string[];
  /** The scopes whose shared data keys the approval hands to the app. */
  keyedScopes: string[];
  /** The paths the protocols add to the app's grant. */
  grantPaths: DispatchGrantPath[];
  /** The Homeserver capabilities the grant gives: exactly the auth request's. */
  capabilities: string;
  /** The Dispatch the identity is enrolled at, or will be enrolled at on approval. */
  dispatchOrigin: string;
  /** When false, approving first enrolls the identity at `dispatchOrigin`. */
  enrolled: boolean;
  /**
   * Whether approving renews this App ID, which an approval on this device enrolled before.
   * Approval refuses a renewal the review didn't show.
   */
  renews: boolean;
  /**
   * The certificate the renewal replaces, when `renews`: approval refuses once another one
   * replaced it, an automatic renewal included, so the user confirms a fresh review.
   */
  renewsCertificate: string | null;
  /**
   * Whether this request was approved already and its answer sent, so there is nothing to
   * confirm: send the user back to the app.
   */
  approvalSent: boolean;
}

/**
 * Whether a Pubky Auth link carries an app's Pubky Dispatch enrollment request
 * (`x-pubky-dispatch-request` among its query parameters). Matches the native parser: the
 * scheme in any case, parameter names percent-decoded, nothing after `#`.
 */
export function isDispatchEnrollmentUrl(authUrl: string): boolean {
  // The URL parser drops leading and trailing spaces and control characters, and tabs and
  // line breaks anywhere, too.
  const url = authUrl
    // eslint-disable-next-line no-control-regex
    .replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '')
    .replace(/[\t\n\r]/g, '');
  if (!/^pubky(auth|ring):/i.test(url)) return false;
  const [beforeFragment = ''] = url.split('#');
  const query = beforeFragment.split('?').slice(1).join('?');
  return query.split('&').some((pair) => {
    const [name = ''] = pair.split('=');
    try {
      return (
        decodeURIComponent(name.replace(/\+/g, ' ')) ===
        'x-pubky-dispatch-request'
      );
    } catch {
      return false;
    }
  });
}

/** Why the Dispatch signer refused a request, for a message in the user's language. */
export type DispatchRefusal =
  | 'no-dispatch'
  | 'other-pubky'
  | 'outside-paths'
  | 'signature'
  /**
   * Also when the app and this signer are on versions that write the request differently, and when
   * the app's client ID starts with `dispatch-app:`.
   */
  | 'link'
  | 'origin'
  | 'request'
  /**
   * Another app or device set the identity up before this device could. It can be this app before a
   * reinstall: go on with `dispatchRestore`, or else `dispatchTakeOverSigning`. Approving again is
   * refused the same way.
   */
  | 'first-enrollment-changed'
  /**
   * The identity already has a Dispatch account this device's signer doesn't hold (a reinstall,
   * a new phone or a second device). This device can't approve or revoke for it before
   * `dispatchRestore` after a reinstall, or else `dispatchTakeOverSigning`.
   */
  | 'first-account-present'
  /**
   * Another app or device manages the identity now: this device signs nothing for it before
   * `dispatchTakeOverSigning`.
   */
  | 'other-signer'
  /**
   * Another connected app holds the shop label the request asks for: disconnect it first.
   * `dispatchLabelHolder` names it.
   */
  | 'label-taken'
  /**
   * The identity's Dispatch lost its account for good, or went back to an earlier version of it. Every
   * app stays cut off until the user has this device or another one start the account again, with
   * `dispatchTakeOverSigning` or `dispatchRestore` and `startAgain`: offer that, and never start it by
   * yourself. In an outage, and while the operator of the Dispatch may still bring the account back,
   * the calls answer the pending code `retry` instead.
   */
  | 'account-lost'
  /**
   * This device can't sign for the identity: the signer's records are damaged or hold an alarm, the
   * signer's backup or `identity.json` can't be read, or the Dispatch needs a newer signer. Approvals,
   * resumes and revocations answer it too, not only `dispatchRestore` and `dispatchTakeOverSigning`.
   * Don't repeat the call by yourself. Offer the user the take-over or `dispatchRestore` with
   * `startAgain`, which clear an alarm about a copy of `identity.json` that contradicted the records.
   * They can also try again later, as a Dispatch that fails for a moment can give the same answer.
   */
  | 'restore'
  /**
   * The store in `storeDir` can't be read with `storeKey`: it was made with another key, or it is
   * damaged. It stays so. Go on with an empty folder and a new key, and call `dispatchRestore`.
   * An error without a code can clear up, as when the folder can't be reached.
   */
  | 'store'
  /**
   * A newer version of the signer wrote this device's signer records, the signer's backup or
   * `identity.json`. Keep `storeDir` and `storeKey`, and tell the user to update the app: the updated
   * one makes the same call. A revocation stays kept, and can have reached the Dispatch already.
   * An approval gets this refusal too when a newer version connected the same app before: the app
   * keeps its access, and it asks again after the update.
   */
  | 'update-required';

/**
 * A saved Dispatch operation is still pending. For `unconfirmed` the grant may
 * already have reached the requesting app. Check that original request. Never
 * send a second grant. Resume leaves an unconfirmed delivery pending.
 * `retry` indicates a network or service interruption. `clock` indicates a
 * clock mismatch. An undelivered approval expires one hour after the user
 * confirmed it on the device clock. A revocation has no deadline.
 */
export type DispatchPending = 'retry' | 'clock' | 'unconfirmed';

/**
 * How far `dispatchResume` got with a kept approval:
 * - `completed`: the app's grant went out.
 * - `pending`: it stays kept, and a later call goes on with it.
 * - `unconfirmed`: the app may have its grant, as `DispatchPending` says. Every call within its hour
 *   answers so.
 * - `dropped`: it ended without a grant, and only this call says so. The user signs in from the app
 *   again.
 */
export type DispatchApprovalOutcome =
  | 'completed'
  | 'pending'
  | 'unconfirmed'
  | 'dropped';

/** An approval that `dispatchResume` found unfinished. */
export interface DispatchResumedApproval {
  /** The App ID, z-base-32. */
  appId: string;
  /** The client ID it was approved for. */
  clientId: string;
  outcome: DispatchApprovalOutcome;
  /**
   * Why it was dropped or still waits, where that is known. `dispatchRefusal`, `dispatchPending` and
   * `dispatchLabelHolder` read it. `null` for one that was dropped because its hour was over, or
   * together with the others because the signer stopped, which `due` says. The one that found that out
   * can have the code of `due` too, such as `account-lost`.
   */
  error: string | null;
}

/** What `dispatchResume` did. */
export interface DispatchResumed {
  /** The approvals it found unfinished, only the newest one of each app. */
  approvals: DispatchResumedApproval[];
  /**
   * Why the other work isn't done: a revocation, a restore or the signer's own. `dispatchRefusal` and
   * `dispatchPending` read it. `null` once it is done. The pending code `retry` also when more of the
   * signer's own work is due than one call does.
   */
  due: string | null;
}

/** The error of a call, or a text that `dispatchResume` answers in place of one. */
type DispatchError = { message: string } | string;

const dispatchMessage = (error: DispatchError): string =>
  typeof error === 'string' ? error : error.message;

/**
 * The Dispatch code an error starts with, and whether it is a refusal or a kept approval. Both
 * bridges pass the native message as is, code first; a code quoted later (a path, a server's
 * reply) doesn't count.
 */
function dispatchCode(
  error: DispatchError
): ['refused' | 'pending', string] | undefined {
  const match = /^dispatch-(refused|pending)\/([a-z-]+):/.exec(
    dispatchMessage(error)
  );
  return match
    ? [match[1] as 'refused' | 'pending', match[2] ?? '']
    : undefined;
}

/**
 * The pending reason that an error from a Dispatch call carries, or a text of `DispatchResumed`, if
 * it is one.
 */
export function dispatchPending(
  error: DispatchError
): DispatchPending | undefined {
  const [kind, code] = dispatchCode(error) ?? [];
  if (kind !== 'pending') return undefined;
  return code === 'retry' || code === 'clock' || code === 'unconfirmed'
    ? code
    : undefined;
}

/**
 * The refusal that an error from a Dispatch call carries, or a text of `DispatchResumed`, if it is
 * one.
 */
export function dispatchRefusal(
  error: DispatchError
): DispatchRefusal | undefined {
  const [kind, code] = dispatchCode(error) ?? [];
  if (kind !== 'refused') return undefined;
  const known: DispatchRefusal[] = [
    'no-dispatch',
    'other-pubky',
    'outside-paths',
    'signature',
    'link',
    'origin',
    'request',
    'first-enrollment-changed',
    'first-account-present',
    'other-signer',
    'label-taken',
    'account-lost',
    'restore',
    'store',
    'update-required',
  ];
  return known.find((refusal) => refusal === code);
}

/**
 * The connected app a `label-taken` refusal names, as `dispatchEnrolledApps` lists it, or
 * `undefined` when this device doesn't know it.
 */
export function dispatchLabelHolder(error: DispatchError): string | undefined {
  // An app chooses its client ID, line breaks included.
  return (
    /^dispatch-refused\/label-taken: ([^]+)$/.exec(
      dispatchMessage(error)
    )?.[1] ?? undefined
  );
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
export async function dispatchReviewRequest(
  authUrl: string,
  publicKey: string,
  storeDir: string,
  storeKey: string
): Promise<Result<DispatchEnrollmentReview>> {
  return typedResult('dispatchReviewRequest', async () =>
    parseNativeJson<DispatchEnrollmentReview>(
      await Pubky.dispatchReviewRequest(authUrl, publicKey, storeDir, storeKey)
    )
  );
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
export async function dispatchApproveRequest(
  authUrl: string,
  secretKey: string,
  storeDir: string,
  storeKey: string,
  review: DispatchEnrollmentReview
): Promise<Result<void>> {
  return typedResult('dispatchApproveRequest', async () => {
    await Pubky.dispatchApproveRequest(
      authUrl,
      secretKey,
      storeDir,
      storeKey,
      JSON.stringify(review)
    );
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
export async function dispatchResume(
  secretKey: string,
  storeDir: string,
  storeKey: string
): Promise<Result<DispatchResumed>> {
  return typedResult('dispatchResume', async () => {
    const resumed = parseNativeJson<Partial<DispatchResumed> | null>(
      await Pubky.dispatchResume(secretKey, storeDir, storeKey)
    );
    const { approvals, due } = resumed ?? {};
    // Earlier libraries answer how many approvals they sent, which says nothing about the rest.
    if (
      !Array.isArray(approvals) ||
      (due !== null && typeof due !== 'string')
    ) {
      throw new Error(
        "the native library doesn't answer in the form this version reads"
      );
    }
    return { approvals, due };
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
export async function dispatchInstallId(
  secretKey: string,
  storeDir: string,
  storeKey: string
): Promise<Result<string | undefined>> {
  return typedResult(
    'dispatchInstallId',
    async () =>
      (await Pubky.dispatchInstallId(secretKey, storeDir, storeKey)) ??
      undefined
  );
}

/** What `dispatchTakeOverSigning` found or did. */
export type DispatchTakenOver =
  | {
      /**
       * `signing`: this install signs for the identity. `none`: the identity has no Dispatch account,
       * or one that only the next approval sets up.
       */
      state: 'signing' | 'none';
      /**
       * The client IDs of the apps that lost their Dispatch enrollment, because the signer's backup
       * couldn't be used or a lost account started again, until the user connects them again.
       */
      reconnect: string[];
    }
  | {
      /**
       * Nothing was changed yet: the signer's backup can't be used, and going on disconnects apps
       * from the Dispatch. Ask the user first.
       */
      state: 'confirm';
      reconnect: string[];
      /**
       * The client IDs of those apps. An app without an active Homeserver grant can't be named, so
       * the list may be too short, or empty.
       */
      lost: string[];
      /**
       * Pass it as `confirmed` once the user agreed to lose these apps. If something changed
       * meanwhile, the answer is `confirm` again.
       */
      survey: string;
    };

/** What `dispatchRestore` found or did. */
export type DispatchRestored =
  | DispatchTakenOver
  /** Another app or device signs for the identity, and nothing was done. */
  | { state: 'other'; reconnect: string[] };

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
export async function dispatchRestore(
  secretKey: string,
  storeDir: string,
  storeKey: string,
  remembered: string | undefined,
  confirmed?: string,
  startAgain = false
): Promise<Result<DispatchRestored>> {
  return typedResult('dispatchRestore', async () =>
    parseNativeJson<DispatchRestored>(
      await Pubky.dispatchRestore(
        secretKey,
        storeDir,
        storeKey,
        remembered ?? null,
        confirmed ?? null,
        startAgain
      )
    )
  );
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
export async function dispatchTakeOverSigning(
  secretKey: string,
  storeDir: string,
  storeKey: string,
  confirmed?: string
): Promise<Result<DispatchTakenOver>> {
  return typedResult('dispatchTakeOverSigning', async () =>
    parseNativeJson<DispatchTakenOver>(
      await Pubky.dispatchTakeOverSigning(
        secretKey,
        storeDir,
        storeKey,
        confirmed ?? null
      )
    )
  );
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
export async function dispatchEnrolledApps(
  publicKey: string,
  storeDir: string,
  storeKey: string
): Promise<Result<string[]>> {
  return typedResult('dispatchEnrolledApps', () =>
    Pubky.dispatchEnrolledApps(publicKey, storeDir, storeKey)
  );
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
export async function dispatchNameApp(
  appId: string,
  clientId: string,
  publicKey: string,
  storeDir: string,
  storeKey: string
): Promise<Result<boolean>> {
  return typedResult('dispatchNameApp', async () =>
    Boolean(
      await Pubky.dispatchNameApp(
        appId,
        clientId,
        publicKey,
        storeDir,
        storeKey
      )
    )
  );
}

/**
 * Whether this device has Dispatch work for the app `clientId` of the identity `publicKey`: an
 * enrollment an approval gave it, an approval kept but not signed yet, or a revocation kept for
 * `dispatchResume`. When true, revoking its access should also call `dispatchRevokeApp`, which
 * revokes or cancels that work. While a restore or take-over is unfinished, or an app is listed by
 * its App ID, it is true for every app, and `dispatchRevokeApp` finds out. Needs no secret key; an
 * empty `storeKey` means this device has no signer store yet.
 */
export async function dispatchAppEnrolled(
  clientId: string,
  publicKey: string,
  storeDir: string,
  storeKey: string
): Promise<Result<boolean>> {
  return typedResult('dispatchAppEnrolled', async () =>
    Boolean(
      await Pubky.dispatchAppEnrolled(clientId, publicKey, storeDir, storeKey)
    )
  );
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
export async function dispatchRevokeApp(
  clientId: string,
  secretKey: string,
  storeDir: string,
  storeKey: string
): Promise<Result<boolean>> {
  return typedResult('dispatchRevokeApp', async () =>
    Boolean(
      await Pubky.dispatchRevokeApp(clientId, secretKey, storeDir, storeKey)
    )
  );
}

/** Revoke a grant. Revoking a `parent` also revokes its children. */
export async function revokeGrant(
  sessionSecret: string,
  grantId: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.revokeGrant(sessionSecret, grantId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function revalidateSession(
  sessionSecret: string
): Promise<Result<SessionInfo | CookieSessionInfo>> {
  try {
    const res = await Pubky.revalidateSession(sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function get(url: string): Promise<Result<string>> {
  try {
    const res = await Pubky.get(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    // Return the raw response directly
    // It will be either:
    // - Plain text (for UTF-8 content)
    // - "base64:..." (for binary content)
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function put(
  url: string,
  content: Object,
  secretKey: string,
  clientId: string
): Promise<Result<string[]>> {
  try {
    const res = await Pubky.put(
      url,
      JSON.stringify(content),
      secretKey,
      clientId
    );
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function publishHttps(
  recordName: string,
  target: string,
  secretKey: string
): Promise<Result<string[]>> {
  try {
    const res = await Pubky.publishHttps(recordName, target, secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export interface IHttpsRecord {
  name: string;
  class: string;
  ttl: number;
  priority: number;
  target: string;
  port?: number;
  alpn?: string[];
}

export interface IHttpsResolveResult {
  public_key: string;
  https_records: IHttpsRecord[];
}

export async function resolveHttps(
  publicKey: string
): Promise<Result<IHttpsResolveResult>> {
  try {
    const res = await Pubky.resolveHttps(publicKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function list(url: string): Promise<Result<string[]>> {
  try {
    const res = await Pubky.list(url);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function deleteFile(
  url: string,
  secretKey: string,
  clientId: string
): Promise<Result<string[]>> {
  try {
    const res = await Pubky.deleteFile(url, secretKey, clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export interface GrantSessionInfo {
  homeserver: string;
  pubky: string;
  client_id: string;
  capabilities: string[];
  grant_id: string;
  token_expires_at: number;
  grant_expires_at: number;
  created_at: number;
  grant_secret: string;
}

export interface CookieSessionInfo {
  pubky: string;
  capabilities: string[];
  session_secret: string;
}

export type SessionInfo = GrantSessionInfo;

export type GrantKind = 'direct' | 'parent' | 'child';

export interface GrantInfo {
  grant_id: string;
  client_id: string;
  capabilities: string;
  issued_at: number;
  expires_at: number;
  kind: GrantKind;
  /** The parent's `grant_id`, for `child` grants. */
  parent_id?: string;
}

export interface IPublicKeyInfo {
  public_key: string;
  uri: string;
}
export interface IGenerateSecretKey extends IPublicKeyInfo {
  secret_key: string;
}
export async function generateSecretKey(): Promise<Result<IGenerateSecretKey>> {
  try {
    const res = await Pubky.generateSecretKey();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function getPublicKeyFromSecretKey(
  secretKey: string
): Promise<Result<IPublicKeyInfo>> {
  try {
    const res = await Pubky.getPublicKeyFromSecretKey(secretKey);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function createRecoveryFile(
  secretKey: string,
  passphrase: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.createRecoveryFile(secretKey, passphrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function decryptRecoveryFile(
  recoveryFile: string,
  passphrase: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.decryptRecoveryFile(recoveryFile, passphrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function getHomeserver(pubky: string): Promise<Result<string>> {
  try {
    const res = await Pubky.getHomeserver(pubky);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function generateMnemonicPhrase(): Promise<Result<string>> {
  try {
    const res = await Pubky.generateMnemonicPhrase();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export interface IMnemonicKeypair extends IGenerateSecretKey {
  mnemonic: string;
}

export async function mnemonicPhraseToKeypair(
  mnemonicPhrase: string
): Promise<Result<IGenerateSecretKey>> {
  try {
    const res = await Pubky.mnemonicPhraseToKeypair(mnemonicPhrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function generateMnemonicPhraseAndKeypair(): Promise<
  Result<IMnemonicKeypair>
> {
  try {
    const res = await Pubky.generateMnemonicPhraseAndKeypair();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function validateMnemonicPhrase(
  mnemonicPhrase: string
): Promise<Result<boolean>> {
  try {
    const res = await Pubky.validateMnemonicPhrase(mnemonicPhrase);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1] === 'true');
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function startAuthFlow(
  capabilities: string,
  clientId: string
): Promise<Result<string>> {
  return startGrantAuthFlow(capabilities, clientId);
}

export async function startGrantAuthFlow(
  capabilities: string,
  clientId: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.startGrantAuthFlow(capabilities, clientId);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function awaitAuthApproval(): Promise<Result<SessionInfo>> {
  return awaitGrantAuthApproval();
}

export async function awaitGrantAuthApproval(): Promise<
  Result<GrantSessionInfo>
> {
  try {
    const res = await Pubky.awaitGrantAuthApproval();
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(JSON.parse(res[1]));
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function putWithSession(
  url: string,
  content: string,
  sessionSecret: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.putWithSession(url, content, sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

export async function deleteWithSession(
  url: string,
  sessionSecret: string
): Promise<Result<string>> {
  try {
    const res = await Pubky.deleteWithSession(url, sessionSecret);
    const errorMessage = nativeResultError(res);
    if (errorMessage) {
      return err(errorMessage);
    }
    return ok(res[1]);
  } catch (e) {
    return err(nativeErrorMessage(e));
  }
}

/** Raw bytes cross the React Native bridge as standard padded base64. */
export type Base64Data = string;
/** UInt64 values are returned as decimal strings to avoid JavaScript precision loss. */
export type UInt64String = string;

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface PubkyClientConfig {
  useTestnet?: boolean;
  testnetHost?: string;
  requestTimeoutMs?: number;
  readTimeoutMs?: number;
  poolMaxIdlePerHost?: number;
  maxErrorBodyBytes?: number;
  userAgentExtra?: string;
}

export interface StorageListOptions {
  reverse?: boolean;
  shallow?: boolean;
  limit?: number;
  cursor?: string;
}

export interface StorageListPage {
  entries: string[];
  nextCursor?: string;
}

export interface StorageResourceStats {
  contentLength?: UInt64String;
  contentType?: string;
  lastModifiedMs?: UInt64String;
  etag?: string;
}

export interface GrantAuthFlowConfig {
  capabilities: string;
  clientId: string;
  /** Presence selects signup; absence selects signin. */
  homeserver?: string;
  signupToken?: string;
  relay?: string;
  /** Exactly 32 bytes encoded as base64. */
  clientSecret?: Base64Data;
  /** Exactly 32 bytes encoded as base64. */
  clientKeySecret?: Base64Data;
  /** Use signed approvals when requesting scoped encryption keys. */
  approvalFormat?: 'bareGrant' | 'signedApprovalV1';
  xSource?: string;
  xSuccess?: string;
  xError?: string;
  xCancel?: string;
}

export interface GrantAuthFlowState {
  authorizationUrl: string;
  /** Sensitive proof-of-possession key material encoded as base64. */
  clientKeySecret: Base64Data;
  /** Sensitive temporary HPKE recipient key encoded as base64. */
  approvalKeySecret?: Base64Data;
}

export interface CustomGrantProof {
  grant: string;
  proof: string;
}

export interface VerifiedCustomGrantProof {
  identity: string;
  clientId: string;
  clientPublicKey: string;
  grantId: string;
  capabilities: Capability[];
  grantIssuedAt: UInt64String;
  grantExpiresAt: UInt64String;
  proofIssuedAt: UInt64String;
  nonce: string;
  data: JsonValue;
}

export interface EventStreamUser {
  publicKey: string;
  cursor?: UInt64String | number;
}

export interface EventStreamConfig {
  users: EventStreamUser[];
  homeserver?: string;
  paths?: string[];
  limit?: number;
  maxEventBytes?: number;
  live?: boolean;
  reverse?: boolean;
  /** Required when any path selects `/priv/...`. */
  sessionSecret?: string;
}

export interface PubkyStorageEvent {
  eventType: 'PUT' | 'DEL' | string;
  resource: string;
  cursor: UInt64String;
  contentHash: string | null;
}

export interface StorageLockInfo {
  id: string;
  path: string;
  token: string;
  timeoutSeconds: UInt64String;
}

const parseNativeJson = <T,>(value: string): T => JSON.parse(value) as T;

export async function configureClient(
  config: PubkyClientConfig
): Promise<Result<void>> {
  return typedResult('configureClient', async () => {
    await Pubky.configureClient(
      JSON.stringify({ useTestnet: false, ...config })
    );
  });
}

/**
 * Rebuild the shared native client for the selected Pubky network.
 * Prefer `configureClient` when timeout or transport settings are also needed.
 */
export async function switchNetwork(
  useTestnet: boolean
): Promise<Result<string[]>> {
  return typedResult('switchNetwork', () => Pubky.switchNetwork(useTestnet));
}

export async function publicGetBytes(
  address: string
): Promise<Result<Base64Data>> {
  return typedResult('publicGetBytes', () => Pubky.publicGetBytes(address));
}

export async function publicExists(address: string): Promise<Result<boolean>> {
  return typedResult('publicExists', () => Pubky.publicExists(address));
}

export async function publicStats(
  address: string
): Promise<Result<StorageResourceStats | null>> {
  return typedResult('publicStats', async () => {
    const value = await Pubky.publicStats(address);
    return value == null ? null : parseNativeJson<StorageResourceStats>(value);
  });
}

export async function publicList(
  address: string,
  options: StorageListOptions = {}
): Promise<Result<StorageListPage>> {
  return typedResult('publicList', async () =>
    parseNativeJson<StorageListPage>(
      await Pubky.publicList(address, JSON.stringify(options))
    )
  );
}

export async function sessionGetBytes(
  pathOrAddress: string,
  sessionSecret: string
): Promise<Result<Base64Data>> {
  return typedResult('sessionGetBytes', () =>
    Pubky.sessionGetBytes(pathOrAddress, sessionSecret)
  );
}

export async function sessionExists(
  pathOrAddress: string,
  sessionSecret: string
): Promise<Result<boolean>> {
  return typedResult('sessionExists', () =>
    Pubky.sessionExists(pathOrAddress, sessionSecret)
  );
}

export async function sessionStats(
  pathOrAddress: string,
  sessionSecret: string
): Promise<Result<StorageResourceStats | null>> {
  return typedResult('sessionStats', async () => {
    const value = await Pubky.sessionStats(pathOrAddress, sessionSecret);
    return value == null ? null : parseNativeJson<StorageResourceStats>(value);
  });
}

export async function sessionList(
  pathOrAddress: string,
  sessionSecret: string,
  options: StorageListOptions = {}
): Promise<Result<StorageListPage>> {
  return typedResult('sessionList', async () =>
    parseNativeJson<StorageListPage>(
      await Pubky.sessionList(
        pathOrAddress,
        sessionSecret,
        JSON.stringify(options)
      )
    )
  );
}

export async function sessionPutBytes(
  pathOrAddress: string,
  content: Base64Data,
  sessionSecret: string
): Promise<Result<void>> {
  return typedResult('sessionPutBytes', async () => {
    await Pubky.sessionPutBytes(pathOrAddress, content, sessionSecret);
  });
}

export async function sessionDelete(
  pathOrAddress: string,
  sessionSecret: string
): Promise<Result<void>> {
  return typedResult('sessionDelete', async () => {
    await Pubky.sessionDelete(pathOrAddress, sessionSecret);
  });
}

export async function startGrantAuthFlowWithConfig(
  config: GrantAuthFlowConfig
): Promise<Result<GrantAuthFlowState>> {
  return typedResult('startGrantAuthFlowWithConfig', async () =>
    parseNativeJson<GrantAuthFlowState>(
      await Pubky.startGrantAuthFlowWithConfig(JSON.stringify(config))
    )
  );
}

/**
 * Save a pending Grant flow while driving it with `pollGrantAuthFlow`.
 * A flow cannot be saved after `awaitGrantAuthFlow` has started waiting.
 */
export async function saveGrantAuthFlow(): Promise<Result<GrantAuthFlowState>> {
  return typedResult('saveGrantAuthFlow', async () =>
    parseNativeJson<GrantAuthFlowState>(await Pubky.saveGrantAuthFlow())
  );
}

export async function restoreGrantAuthFlow(
  state: GrantAuthFlowState
): Promise<Result<string>> {
  return typedResult('restoreGrantAuthFlow', () =>
    Pubky.restoreGrantAuthFlow(JSON.stringify(state))
  );
}

export async function pollGrantAuthFlow(): Promise<
  Result<GrantSessionInfo | null>
> {
  return typedResult('pollGrantAuthFlow', async () => {
    const value = await Pubky.pollGrantAuthFlow();
    return value == null ? null : parseNativeJson<GrantSessionInfo>(value);
  });
}

/**
 * Wait until the current Grant flow completes.
 * While this call is pending, the flow cannot be saved or cancelled.
 */
export async function awaitGrantAuthFlow(): Promise<Result<GrantSessionInfo>> {
  return typedResult('awaitGrantAuthFlow', async () =>
    parseNativeJson<GrantSessionInfo>(await Pubky.awaitGrantAuthFlow())
  );
}

/**
 * Cancel a pending Grant flow between polling calls.
 * This does not abort an already-pending `awaitGrantAuthFlow` call.
 */
export async function cancelGrantAuthFlow(): Promise<Result<void>> {
  return typedResult('cancelGrantAuthFlow', async () => {
    await Pubky.cancelGrantAuthFlow();
  });
}

/** Create a custom proof locally with a Grant session's proof-of-possession key. */
export async function createCustomGrantProof(
  sessionSecret: string,
  data: JsonValue
): Promise<Result<CustomGrantProof>> {
  return typedResult('createCustomGrantProof', async () =>
    parseNativeJson<CustomGrantProof>(
      await Pubky.createCustomGrantProof(sessionSecret, JSON.stringify(data))
    )
  );
}

/** Verify both signatures and the Grant binding without contacting a homeserver. */
export async function verifyCustomGrantProof(
  proof: CustomGrantProof,
  clockSkewSeconds = 30
): Promise<Result<VerifiedCustomGrantProof>> {
  return typedResult('verifyCustomGrantProof', async () => {
    const value = parseNativeJson<
      Omit<VerifiedCustomGrantProof, 'data'> & { dataJson: string }
    >(
      await Pubky.verifyCustomGrantProof(
        JSON.stringify(proof),
        clockSkewSeconds
      )
    );
    const { dataJson, ...verified } = value;
    return { ...verified, data: JSON.parse(dataJson) };
  });
}

/**
 * Return scoped encryption-key approvals from a stored Grant credential.
 * `null` means a legacy bare Grant; an empty array means a signed approval with no keys.
 */
export async function grantEncryptionKeyScopes(
  sessionSecret: string
): Promise<Result<string[] | null>> {
  return typedResult('grantEncryptionKeyScopes', () =>
    Pubky.grantEncryptionKeyScopes(sessionSecret)
  );
}

/** Derive a 32-byte content key, returned as base64, for an approved file path. */
export async function deriveGrantEncryptionKey(
  sessionSecret: string,
  path: string
): Promise<Result<Base64Data | null>> {
  return typedResult('deriveGrantEncryptionKey', () =>
    Pubky.deriveGrantEncryptionKey(sessionSecret, path)
  );
}

export type GrantDelegationSupport = 'supported' | 'unsupported' | 'unknown';

/** Check whether the user's homeserver supports parent and child grants. */
export async function grantDelegationSupport(
  userPublicKey: string
): Promise<Result<GrantDelegationSupport>> {
  return typedResult('grantDelegationSupport', () =>
    Pubky.grantDelegationSupport(userPublicKey)
  );
}

/** Return the confidential signed approval embedded in a V2 Grant credential. */
export async function grantSignedApproval(
  sessionSecret: string
): Promise<Result<string | null>> {
  return typedResult('grantSignedApproval', () =>
    Pubky.grantSignedApproval(sessionSecret)
  );
}

export async function signInGrantBlocking(
  secretKey: string,
  clientId: string
): Promise<Result<GrantSessionInfo>> {
  return typedResult('signInGrantBlocking', async () =>
    parseNativeJson<GrantSessionInfo>(
      await Pubky.signInGrantBlocking(secretKey, clientId)
    )
  );
}

type NativeEventSubscription = { remove(): void };

const storageEventSubscriptions = new Map<string, NativeEventSubscription[]>();
const pendingStreamStops = new Set<Promise<Result<UInt64String>>>();
let storageEventSequence = 0;

const removeLocalStorageEventSubscription = (subscriptionId: string): void => {
  storageEventSubscriptions
    .get(subscriptionId)
    ?.forEach((item) => item.remove());
  storageEventSubscriptions.delete(subscriptionId);
};

export interface EventStreamCallbacks {
  onEvent(event: PubkyStorageEvent): void;
  onError?(error: PubkyError): void;
  onComplete?(): void;
}

export interface EventStreamSubscription {
  id: string;
  remove(): Promise<Result<boolean>>;
}

export async function startEventStream(
  config: EventStreamConfig,
  callbacks: EventStreamCallbacks
): Promise<Result<EventStreamSubscription>> {
  const subscriptionId = `pubky-storage-${Date.now()}-${++storageEventSequence}`;

  const subscriptions: NativeEventSubscription[] = [
    eventEmitter.addListener(
      'PubkyStorageEvent',
      (body: { subscriptionId?: string; event?: PubkyStorageEvent }) => {
        if (body.subscriptionId === subscriptionId && body.event) {
          callbacks.onEvent(body.event);
        }
      }
    ),
    eventEmitter.addListener(
      'PubkyStorageEventError',
      (body: { subscriptionId?: string; message?: string }) => {
        if (body.subscriptionId !== subscriptionId) return;
        removeLocalStorageEventSubscription(subscriptionId);
        callbacks.onError?.(
          nativePubkyError(
            body.message ?? 'Event stream failed',
            'startEventStream'
          )
        );
        Pubky.stopStorageEventStream(subscriptionId).catch(() => undefined);
      }
    ),
    eventEmitter.addListener(
      'PubkyStorageEventComplete',
      (body: { subscriptionId?: string }) => {
        if (body.subscriptionId !== subscriptionId) return;
        removeLocalStorageEventSubscription(subscriptionId);
        callbacks.onComplete?.();
        Pubky.stopStorageEventStream(subscriptionId).catch(() => undefined);
      }
    ),
  ];
  storageEventSubscriptions.set(subscriptionId, subscriptions);

  const started = await typedResult('startEventStream', async () => {
    const configJson = JSON.stringify({
      paths: [],
      live: false,
      reverse: false,
      ...config,
    });
    const subscription = {
      id: subscriptionId,
      remove: () => stopEventStream(subscriptionId),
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

export async function stopEventStream(
  subscriptionId: string
): Promise<Result<boolean>> {
  removeLocalStorageEventSubscription(subscriptionId);
  return typedResult('stopEventStream', () =>
    Pubky.stopStorageEventStream(subscriptionId)
  );
}

export async function stopAllEventStreams(): Promise<Result<UInt64String>> {
  [...storageEventSubscriptions.keys()].forEach(
    removeLocalStorageEventSubscription
  );
  const stopping = typedResult<UInt64String>('stopAllEventStreams', () =>
    Pubky.stopAllStorageEventStreams()
  );
  pendingStreamStops.add(stopping);
  try {
    return await stopping;
  } finally {
    pendingStreamStops.delete(stopping);
  }
}

export async function acquireStorageLock(
  pathOrAddress: string,
  sessionSecret: string,
  timeoutSeconds: number
): Promise<Result<StorageLockInfo>> {
  return typedResult('acquireStorageLock', async () =>
    parseNativeJson<StorageLockInfo>(
      await Pubky.acquireStorageLock(
        pathOrAddress,
        sessionSecret,
        timeoutSeconds
      )
    )
  );
}

export async function refreshStorageLock(
  lockId: string,
  timeoutSeconds: number
): Promise<Result<StorageLockInfo>> {
  return typedResult('refreshStorageLock', async () =>
    parseNativeJson<StorageLockInfo>(
      await Pubky.refreshStorageLock(lockId, timeoutSeconds)
    )
  );
}

export async function putWithStorageLock(
  lockId: string,
  content: Base64Data
): Promise<Result<void>> {
  return typedResult('putWithStorageLock', async () => {
    await Pubky.putWithStorageLock(lockId, content);
  });
}

export async function deleteWithStorageLock(
  lockId: string
): Promise<Result<void>> {
  return typedResult('deleteWithStorageLock', async () => {
    await Pubky.deleteWithStorageLock(lockId);
  });
}

/**
 * Releases a storage lock. The handle is consumed even if the server-side
 * unlock fails, so the same `lockId` cannot be retried. In that case, the
 * server lock can remain active until its timeout expires.
 */
export async function releaseStorageLock(
  lockId: string
): Promise<Result<void>> {
  return typedResult('releaseStorageLock', async () => {
    await Pubky.releaseStorageLock(lockId);
  });
}
