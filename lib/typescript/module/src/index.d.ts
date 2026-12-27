import { type Result } from '@synonymdev/result';
export type PubkyErrorKind = 'transport' | 'server' | 'validation' | 'decodeJson' | 'pkarr' | 'parse' | 'authentication' | 'build' | 'state' | 'credentialRefresh' | 'oversized' | 'unknown';
export type TransportErrorKind = 'timeout' | 'connection' | 'tlsVerification' | 'body' | 'decode' | 'invalidRequest' | 'other';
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
export declare class PubkyError extends Error {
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
    constructor(message: string, details?: PubkyErrorDetails);
}
export declare function setEventListener(callback: (eventData: string) => void): Promise<Result<void>>;
export declare function removeEventListener(): Promise<Result<void>>;
export declare function auth(url: string, secretKey: string): Promise<Result<string[]>>;
/**
 * Approve only a user-selected subset of an auth request's capabilities.
 *
 * Capabilities use Pubky's comma-separated `scope:actions` format. Native
 * validation rejects any selection that exceeds the original request. Pass an
 * empty string to grant no capabilities, except for `parent_grant` requests,
 * which need at least one capability and at most 4,096 bytes.
 */
export declare function authWithCapabilities(url: string, secretKey: string, approvedCapabilities: string): Promise<Result<string>>;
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
    secret?: never;
    approval_format?: never;
    homeserver?: never;
    signup_token?: never;
    expected_signer?: never;
};
export type PubkyAuthDetails = PubkyRequestAuthDetails | PubkyParentGrantAuthDetails;
type DeepLinkLocation = {
    scheme: 'pubkyauth' | 'pubkyring';
    url: string;
};
export type PubkyDeepLinkDetails = (DeepLinkLocation & XCallbackDetails & {
    kind: 'signin' | 'signup' | 'direct_signup' | 'signin_grant' | 'signup_grant' | 'secret_export';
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
}) | (DeepLinkLocation & PubkyParentGrantAuthDetails);
export declare function parseAuthUrl(url: string): Promise<Result<PubkyAuthDetails>>;
export declare function parseDeepLink(url: string): Promise<Result<PubkyDeepLinkDetails>>;
export declare function publish(recordName: string, recordContent: string, secretKey: string): Promise<Result<string[]>>;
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
export declare function resolve(publicKey: string): Promise<Result<IDNSPacket>>;
export declare function getSignupToken(homeserverPubky: string, adminPassword: string): Promise<Result<string>>;
export declare function signUp(secretKey: string, homeserver: string, signupToken: string | undefined, clientId: string): Promise<Result<SessionInfo>>;
export declare function signUpGrant(secretKey: string, homeserver: string, signupToken: string | undefined, clientId: string): Promise<Result<GrantSessionInfo>>;
export declare function republishHomeserver(secretKey: string, homeserver: string): Promise<Result<string>>;
export declare function signIn(secretKey: string, clientId: string): Promise<Result<SessionInfo>>;
export declare function signInGrant(secretKey: string, clientId: string): Promise<Result<GrantSessionInfo>>;
export declare function signOut(sessionSecret: string): Promise<Result<string>>;
export type StorageQuotaLimit = {
    kind: 'unlimited';
} | {
    kind: 'megabytes';
    value: UInt64String;
};
export type RateQuotaLimit = {
    kind: 'unlimited';
} | {
    kind: 'rate';
    value: string;
};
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
    effective: QuotaLimits & Required<Pick<QuotaLimits, 'storageQuotaMb' | 'rateRead' | 'rateWrite'>>;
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
export declare function getAccount(sessionSecret: string): Promise<Result<AccountInfo>>;
export declare function listGrants(sessionSecret: string): Promise<Result<GrantInfo[]>>;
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
export declare function isDispatchEnrollmentUrl(authUrl: string): boolean;
/** Why the Dispatch signer refused a request, for a message in the user's language. */
export type DispatchRefusal = 'no-dispatch' | 'other-pubky' | 'outside-paths' | 'signature'
/**
 * Also when the app and this signer are on versions that write the request differently, and when
 * the app's client ID starts with `dispatch-app:`.
 */
 | 'link' | 'origin' | 'request'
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
export type DispatchApprovalOutcome = 'completed' | 'pending' | 'unconfirmed' | 'dropped';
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
type DispatchError = {
    message: string;
} | string;
/**
 * The pending reason that an error from a Dispatch call carries, or a text of `DispatchResumed`, if
 * it is one.
 */
export declare function dispatchPending(error: DispatchError): DispatchPending | undefined;
/**
 * The refusal that an error from a Dispatch call carries, or a text of `DispatchResumed`, if it is
 * one.
 */
export declare function dispatchRefusal(error: DispatchError): DispatchRefusal | undefined;
/**
 * The connected app a `label-taken` refusal names, as `dispatchEnrolledApps` lists it, or
 * `undefined` when this device doesn't know it.
 */
export declare function dispatchLabelHolder(error: DispatchError): string | undefined;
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
export declare function dispatchReviewRequest(authUrl: string, publicKey: string, storeDir: string, storeKey: string): Promise<Result<DispatchEnrollmentReview>>;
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
export declare function dispatchApproveRequest(authUrl: string, secretKey: string, storeDir: string, storeKey: string, review: DispatchEnrollmentReview): Promise<Result<void>>;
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
export declare function dispatchResume(secretKey: string, storeDir: string, storeKey: string): Promise<Result<DispatchResumed>>;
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
export declare function dispatchInstallId(secretKey: string, storeDir: string, storeKey: string): Promise<Result<string | undefined>>;
/** What `dispatchTakeOverSigning` found or did. */
export type DispatchTakenOver = {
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
} | {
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
export type DispatchRestored = DispatchTakenOver
/** Another app or device signs for the identity, and nothing was done. */
 | {
    state: 'other';
    reconnect: string[];
};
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
export declare function dispatchRestore(secretKey: string, storeDir: string, storeKey: string, remembered: string | undefined, confirmed?: string, startAgain?: boolean): Promise<Result<DispatchRestored>>;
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
export declare function dispatchTakeOverSigning(secretKey: string, storeDir: string, storeKey: string, confirmed?: string): Promise<Result<DispatchTakenOver>>;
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
export declare function dispatchEnrolledApps(publicKey: string, storeDir: string, storeKey: string): Promise<Result<string[]>>;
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
export declare function dispatchNameApp(appId: string, clientId: string, publicKey: string, storeDir: string, storeKey: string): Promise<Result<boolean>>;
/**
 * Whether this device has Dispatch work for the app `clientId` of the identity `publicKey`: an
 * enrollment an approval gave it, an approval kept but not signed yet, or a revocation kept for
 * `dispatchResume`. When true, revoking its access should also call `dispatchRevokeApp`, which
 * revokes or cancels that work. While a restore or take-over is unfinished, or an app is listed by
 * its App ID, it is true for every app, and `dispatchRevokeApp` finds out. Needs no secret key; an
 * empty `storeKey` means this device has no signer store yet.
 */
export declare function dispatchAppEnrolled(clientId: string, publicKey: string, storeDir: string, storeKey: string): Promise<Result<boolean>>;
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
export declare function dispatchRevokeApp(clientId: string, secretKey: string, storeDir: string, storeKey: string): Promise<Result<boolean>>;
/** Revoke a grant. Revoking a `parent` also revokes its children. */
export declare function revokeGrant(sessionSecret: string, grantId: string): Promise<Result<string>>;
export declare function revalidateSession(sessionSecret: string): Promise<Result<SessionInfo | CookieSessionInfo>>;
export declare function get(url: string): Promise<Result<string>>;
export declare function put(url: string, content: Object, secretKey: string, clientId: string): Promise<Result<string[]>>;
export declare function publishHttps(recordName: string, target: string, secretKey: string): Promise<Result<string[]>>;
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
export declare function resolveHttps(publicKey: string): Promise<Result<IHttpsResolveResult>>;
export declare function list(url: string): Promise<Result<string[]>>;
export declare function deleteFile(url: string, secretKey: string, clientId: string): Promise<Result<string[]>>;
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
export declare function generateSecretKey(): Promise<Result<IGenerateSecretKey>>;
export declare function getPublicKeyFromSecretKey(secretKey: string): Promise<Result<IPublicKeyInfo>>;
export declare function createRecoveryFile(secretKey: string, passphrase: string): Promise<Result<string>>;
export declare function decryptRecoveryFile(recoveryFile: string, passphrase: string): Promise<Result<string>>;
export declare function getHomeserver(pubky: string): Promise<Result<string>>;
export declare function generateMnemonicPhrase(): Promise<Result<string>>;
export interface IMnemonicKeypair extends IGenerateSecretKey {
    mnemonic: string;
}
export declare function mnemonicPhraseToKeypair(mnemonicPhrase: string): Promise<Result<IGenerateSecretKey>>;
export declare function generateMnemonicPhraseAndKeypair(): Promise<Result<IMnemonicKeypair>>;
export declare function validateMnemonicPhrase(mnemonicPhrase: string): Promise<Result<boolean>>;
export declare function startAuthFlow(capabilities: string, clientId: string): Promise<Result<string>>;
export declare function startGrantAuthFlow(capabilities: string, clientId: string): Promise<Result<string>>;
export declare function awaitAuthApproval(): Promise<Result<SessionInfo>>;
export declare function awaitGrantAuthApproval(): Promise<Result<GrantSessionInfo>>;
export declare function putWithSession(url: string, content: string, sessionSecret: string): Promise<Result<string>>;
export declare function deleteWithSession(url: string, sessionSecret: string): Promise<Result<string>>;
/** Raw bytes cross the React Native bridge as standard padded base64. */
export type Base64Data = string;
/** UInt64 values are returned as decimal strings to avoid JavaScript precision loss. */
export type UInt64String = string;
export type JsonValue = null | boolean | number | string | JsonValue[] | {
    [key: string]: JsonValue;
};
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
export declare function configureClient(config: PubkyClientConfig): Promise<Result<void>>;
/**
 * Rebuild the shared native client for the selected Pubky network.
 * Prefer `configureClient` when timeout or transport settings are also needed.
 */
export declare function switchNetwork(useTestnet: boolean): Promise<Result<string[]>>;
export declare function publicGetBytes(address: string): Promise<Result<Base64Data>>;
export declare function publicExists(address: string): Promise<Result<boolean>>;
export declare function publicStats(address: string): Promise<Result<StorageResourceStats | null>>;
export declare function publicList(address: string, options?: StorageListOptions): Promise<Result<StorageListPage>>;
export declare function sessionGetBytes(pathOrAddress: string, sessionSecret: string): Promise<Result<Base64Data>>;
export declare function sessionExists(pathOrAddress: string, sessionSecret: string): Promise<Result<boolean>>;
export declare function sessionStats(pathOrAddress: string, sessionSecret: string): Promise<Result<StorageResourceStats | null>>;
export declare function sessionList(pathOrAddress: string, sessionSecret: string, options?: StorageListOptions): Promise<Result<StorageListPage>>;
export declare function sessionPutBytes(pathOrAddress: string, content: Base64Data, sessionSecret: string): Promise<Result<void>>;
export declare function sessionDelete(pathOrAddress: string, sessionSecret: string): Promise<Result<void>>;
export declare function startGrantAuthFlowWithConfig(config: GrantAuthFlowConfig): Promise<Result<GrantAuthFlowState>>;
/**
 * Save a pending Grant flow while driving it with `pollGrantAuthFlow`.
 * A flow cannot be saved after `awaitGrantAuthFlow` has started waiting.
 */
export declare function saveGrantAuthFlow(): Promise<Result<GrantAuthFlowState>>;
export declare function restoreGrantAuthFlow(state: GrantAuthFlowState): Promise<Result<string>>;
export declare function pollGrantAuthFlow(): Promise<Result<GrantSessionInfo | null>>;
/**
 * Wait until the current Grant flow completes.
 * While this call is pending, the flow cannot be saved or cancelled.
 */
export declare function awaitGrantAuthFlow(): Promise<Result<GrantSessionInfo>>;
/**
 * Cancel a pending Grant flow between polling calls.
 * This does not abort an already-pending `awaitGrantAuthFlow` call.
 */
export declare function cancelGrantAuthFlow(): Promise<Result<void>>;
/** Create a custom proof locally with a Grant session's proof-of-possession key. */
export declare function createCustomGrantProof(sessionSecret: string, data: JsonValue): Promise<Result<CustomGrantProof>>;
/** Verify both signatures and the Grant binding without contacting a homeserver. */
export declare function verifyCustomGrantProof(proof: CustomGrantProof, clockSkewSeconds?: number): Promise<Result<VerifiedCustomGrantProof>>;
/**
 * Return scoped encryption-key approvals from a stored Grant credential.
 * `null` means a legacy bare Grant; an empty array means a signed approval with no keys.
 */
export declare function grantEncryptionKeyScopes(sessionSecret: string): Promise<Result<string[] | null>>;
/** Derive a 32-byte content key, returned as base64, for an approved file path. */
export declare function deriveGrantEncryptionKey(sessionSecret: string, path: string): Promise<Result<Base64Data | null>>;
export type GrantDelegationSupport = 'supported' | 'unsupported' | 'unknown';
/** Check whether the user's homeserver supports parent and child grants. */
export declare function grantDelegationSupport(userPublicKey: string): Promise<Result<GrantDelegationSupport>>;
/** Return the confidential signed approval embedded in a V2 Grant credential. */
export declare function grantSignedApproval(sessionSecret: string): Promise<Result<string | null>>;
export declare function signInGrantBlocking(secretKey: string, clientId: string): Promise<Result<GrantSessionInfo>>;
export interface EventStreamCallbacks {
    onEvent(event: PubkyStorageEvent): void;
    onError?(error: PubkyError): void;
    onComplete?(): void;
}
export interface EventStreamSubscription {
    id: string;
    remove(): Promise<Result<boolean>>;
}
export declare function startEventStream(config: EventStreamConfig, callbacks: EventStreamCallbacks): Promise<Result<EventStreamSubscription>>;
export declare function stopEventStream(subscriptionId: string): Promise<Result<boolean>>;
export declare function stopAllEventStreams(): Promise<Result<UInt64String>>;
export declare function acquireStorageLock(pathOrAddress: string, sessionSecret: string, timeoutSeconds: number): Promise<Result<StorageLockInfo>>;
export declare function refreshStorageLock(lockId: string, timeoutSeconds: number): Promise<Result<StorageLockInfo>>;
export declare function putWithStorageLock(lockId: string, content: Base64Data): Promise<Result<void>>;
export declare function deleteWithStorageLock(lockId: string): Promise<Result<void>>;
/**
 * Releases a storage lock. The handle is consumed even if the server-side
 * unlock fails, so the same `lockId` cannot be retried. In that case, the
 * server lock can remain active until its timeout expires.
 */
export declare function releaseStorageLock(lockId: string): Promise<Result<void>>;
export {};
//# sourceMappingURL=index.d.ts.map