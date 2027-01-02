# react-native-pubky

React Native bindings for the [Pubky SDK](https://github.com/pubky/pubky-homeserver).

## Installation

```sh
npm install @synonymdev/react-native-pubky
```

## Implementation Status

### Implemented Methods

- [x] [auth](#auth): Approve all requested authentication capabilities.
- [x] [authWithCapabilities](#authWithCapabilities): Approve a user-selected capability subset, including [parent grants](#parentGrants).
- [x] [grantDelegationSupport](#parentGrants): Check whether a user's homeserver supports parent and child grants.
- [x] [parseAuthUrl](#parseAuthUrl): Method to decode an authUrl.
- [x] [publish](#publish): Functionality to publish content.
- [x] [resolve](#resolve): Functionality to resolve content.
- [x] [publishHttps](#publishHttps): Publish HTTPS records.
- [x] [resolveHttps](#resolveHttps): Resolve HTTPS records.
- [x] [getSignupToken](#getSignupToken): Get a signup token from a homeserver with admin credentials.
- [x] [signUp](#signUp): Grant sign-up to a homeserver and update Pkarr accordingly, with optional signup token support.
- [x] signUpGrant: Explicit Grant sign-up method.
- [x] [republishHomeserver](#republishHomeserver): Republish homeserver information to the DHT.
- [x] [signIn](#signIn): Grant sign-in to a homeserver.
- [x] signInGrant: Explicit Grant sign-in method.
- [x] [signOut](#signOut): Sign-out from a homeserver.
- [x] [getAccount](#getAccount) reads account details, storage usage and quotas.
- [x] [listGrants](#listGrants) / [revokeGrant](#revokeGrant): List and revoke direct, parent and child grants using a root-capability session.
- [x] [Pubky Dispatch enrollment](#dispatch): Review, approve and revoke an app's Dispatch enrollment (Paykit) carried by a Pubky Auth link.
- [x] [put](#put): Upload a small payload to a given path.
- [x] [get](#get): Download a small payload from a given path relative to a pubky author.
- [x] [list](#list): Returns a list of Pubky URLs of the files in the path of the `url` provided.
- [x] [delete](#delete): Delete a file at a path relative to a pubky author.
- [x] [generateSecretKey](#generateSecretKey): Generate a secret key.
- [x] [getPublicKeyFromSecretKey](#getPublicKeyFromSecretKey): Get the public key string and uri from a secret key.
- [x] [create_recovery_file](#createRecoveryFile): Create a recovery file.
- [x] [decrypt_recovery_file](#decryptRecoveryFile): Decrypt a recovery file.
- [x] [getHomeserver](#getHomeserver): Get homeserver URL from a public key.
- [x] [startAuthFlow](#startAuthFlow): Start a Grant authentication flow with requested capabilities.
- [x] [awaitAuthApproval](#awaitAuthApproval): Await approval of a pending Grant auth flow.
- [x] startGrantAuthFlow / awaitGrantAuthApproval: Explicit Grant auth-flow methods.
- [x] [putWithSession](#putWithSession): Upload content to a path using session-based authentication.
- [x] [deleteWithSession](#deleteWithSession): Delete content at a path using session-based authentication.
- [x] Client configuration and network switching: Configure testnet, request/read timeouts, pooling, error limits, and user-agent metadata.
- [x] Binary storage APIs: Public and authenticated reads, writes, deletes, existence checks, metadata, and paginated listings.
- [x] Configurable Grant flows: Sign-in/sign-up configuration, persistence, restoration, polling, cancellation, and blocking sign-in.
- [x] Grant APIs support signed approvals, scoped encryption keys, and custom proofs you can verify offline.
- [x] Storage event streams: Subscribe to public or private PUT/DEL events and stop individual or all subscriptions.
- [x] WebDAV storage locks: Acquire, refresh, write/delete with, and release authenticated locks.
- [x] Typed Pubky errors: Inspect error kind, operation, HTTP status, retryability, authentication expiry, and response size limits.

## Upgrade an existing app

Cookie sessions can no longer be created. Use the Grant methods instead:

| Removed | Use |
| --- | --- |
| `signUpCookie` | `signUpGrant` |
| `signInCookie` | `signInGrant` |
| `signInCookieBlocking` | `signInGrantBlocking` |
| `startCookieAuthFlow` | `startGrantAuthFlow` |
| `awaitCookieAuthApproval` | `awaitGrantAuthApproval` |

`parseAuthUrl` and `parseDeepLink` now accept `parent_grant` links, which
earlier versions rejected. If your code treats an unrecognized `kind` as a
sign-in, handle `parent_grant` first. Otherwise `auth` approves the parent
grant with every requested capability, including encryption keys.

Storage APIs return plain-text paths. If your app saved output from bindings
that returned percent-encoded paths, decode the path portion of these values
once with `decodeURIComponent` during migration.

- Entries from `list`, `publicList`, or `sessionList`
- Pagination cursors (`nextCursor`) from `publicList` or `sessionList`
- Storage event addresses (`resource`)

Use plain-text SDK paths and URLs your app constructed as-is.

## Usage

`signUp`, `signIn`, `startAuthFlow`, and `awaitAuthApproval` are Grant-auth aliases. Use the explicit `*Grant` names when the distinction matters.

### Client APIs for Android and iOS

- `configureClient` and `switchNetwork` control the shared native client.
- `publicGetBytes`, `publicExists`, `publicStats`, and `publicList` read public storage.
- `sessionGetBytes`, `sessionExists`, `sessionStats`, `sessionList`, `sessionPutBytes`, and `sessionDelete` use either a Grant or legacy cookie session secret.
- `startGrantAuthFlowWithConfig`, `saveGrantAuthFlow`, `restoreGrantAuthFlow`, `pollGrantAuthFlow`, `awaitGrantAuthFlow`, and `cancelGrantAuthFlow` support configurable and resumable Grant flows.
- `createCustomGrantProof` and `verifyCustomGrantProof` create and verify application-defined Grant proofs locally.
- `grantEncryptionKeyScopes`, `deriveGrantEncryptionKey`, and `grantSignedApproval` expose signed-approval key material.
- `signInGrantBlocking` provides blocking sign-in when that execution model is appropriate.
- `startEventStream`, `stopEventStream`, and `stopAllEventStreams` manage live storage events.
- `acquireStorageLock`, `refreshStorageLock`, `putWithStorageLock`, `deleteWithStorageLock`, and `releaseStorageLock` manage WebDAV locks. Releasing consumes the local handle even if the server-side unlock fails; the server lock can then remain active until its timeout expires.

Grant-flow persistence and cancellation are available while driving a flow with `pollGrantAuthFlow`. Once `awaitGrantAuthFlow` starts waiting, the native flow is owned by that pending call and cannot be saved or cancelled. Use polling when an application needs resumability or cancellation.

Binary values cross the React Native bridge as standard padded base64 strings. Unsigned 64-bit values are returned as decimal strings so JavaScript does not lose precision. New client APIs return `PubkyError` on failure; use its `kind`, `operation`, `status`, `retryable`, `expired`, `limit`, and `response` fields for structured handling.

```ts
import {
  publicGetBytes,
  PubkyError,
  sessionPutBytes,
  type Base64Data,
} from '@synonymdev/react-native-pubky';

const content: Base64Data = 'SGVsbG8=';
await sessionPutBytes('/pub/example/message.txt', content, sessionSecret);

const result = await publicGetBytes('pubky://user/pub/example/message.txt');
if (result.isErr()) {
  if (result.error instanceof PubkyError) {
    console.log(result.error.kind, result.error.status);
  } else {
    console.log(result.error.message);
  }
}
```

### <a name="auth"></a>Auth

```js
import { auth } from '@synonymdev/react-native-pubky';

const authRes = await auth(
  'pubkyauth:///?caps=/pub/pubky.app/:rw,/pub/foo.bar/file:r&secret=U55XnoH6vsMCpx1pxHtt8fReVg4Brvu9C0gUBuw-Jkw&relay=http://167.86.102.121:4173/',
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
);
if (authRes.isErr()) {
  console.log(authRes.error.message);
  return;
}
console.log(authRes.value);
```

### <a name="authWithCapabilities"></a>authWithCapabilities

Use `authWithCapabilities` when the user approves only part of an app's
request. `approvedCapabilities` uses Pubky's comma-separated
`scope:actions` format; the SDK rejects selections outside the original
request. An empty string authenticates without capabilities, except for
[parent grants](#parentGrants).

```js
import { authWithCapabilities } from '@synonymdev/react-native-pubky';

const authRes = await authWithCapabilities(
  pubkyAuthUrl,
  secretKey,
  '/pub/example/:r'
);
```

### <a name="parentGrants"></a>Approve a parent grant

A parent grant lets a holder, such as Pubky Accounts, sign in apps with child
grants. For these requests, `parseAuthUrl` and `parseDeepLink` return
`kind: 'parent_grant'` with `client_id`, `client_public_key`,
`ephemeral_public_key`, `relay`, and `capabilities`.

Check the user's homeserver before showing consent, then send only the
selection the user approved. `e` shares the scope's encryption keys, including
those of every file under a directory.

```ts
import {
  authWithCapabilities,
  grantDelegationSupport,
} from '@synonymdev/react-native-pubky';

const support = await grantDelegationSupport(userPublicKey);
if (support.isErr() || support.value !== 'supported') {
  // 'unsupported' needs a homeserver upgrade; 'unknown' or an error can be retried.
  return;
}

// After consent: share the /priv/ keys only if the user agreed to.
const approved = shareKeys ? '/pub/:rw,/priv/:rwe' : '/pub/:rw,/priv/:rw';
await authWithCapabilities(url, secretKey, approved);
```

The selection can't be empty and must fit in 4,096 bytes.

### <a name="parseAuthUrl"></a>parseAuthUrl

```js
import { parseAuthUrl } from '@synonymdev/react-native-pubky';

const pubkyAuthUrl =
  'pubkyauth:///?relay=https://demo.httprelay.io/link&capabilities=/pub/pubky.app/:rw,/pub/example.com/nested/:rw&secret=FyzJ3gJ1W7boyFZC1Do9fYrRmDNgCLNRwEu_gaBgPUA';
const parseRes = await parseAuthUrl(pubkyAuthUrl);
if (parseRes.isErr()) {
  console.log(parseRes.error.message);
  return;
}
console.log(parseRes.value);
```

### <a name="publish"></a>publish

```js
import { publish } from '@synonymdev/react-native-pubky';

const publishRes = await publish(
  'recordnametest',
  'recordcontenttest',
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
);
if (publishRes.isErr()) {
  console.log(publishRes.error.message);
  return;
}
console.log(publishRes.value);
```

### <a name="resolve"></a>resolve

```js
import { resolve } from '@synonymdev/react-native-pubky';

const resolveRes = await resolve(
  'z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty'
);
if (resolveRes.isErr()) {
  console.log(resolveRes.error.message);
  return;
}
console.log(resolveRes.value);
```

### <a name="publishHttps"></a>publishHttps

```js
import { publishHttps } from '@synonymdev/react-native-pubky';

const publishHttpsRes = await publishHttps(
  'example.com', // Record Name
  'target.example.com', // Target
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' // Secret Key
);
if (publishHttpsRes.isErr()) {
  console.log(publishHttpsRes.error.message);
  return;
}
console.log(publishHttpsRes.value);
```

### <a name="resolveHttps"></a>resolveHttps

```js
import { resolveHttps } from '@synonymdev/react-native-pubky';

const resolveHttpsRes = await resolveHttps(
  'z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty' // Public key
);
if (resolveHttpsRes.isErr()) {
  console.log(resolveHttpsRes.error.message);
  return;
}
console.log(resolveHttpsRes.value);
```

### <a name="put"></a>put

```js
import { put } from '@synonymdev/react-native-pubky';

const putRes = await put(
  'pubky://z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty/pub/synonym.to', // URL
  { data: 'test content' }, // Content
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Secret Key
  'my-app.example' // Client ID
);
if (putRes.isErr()) {
  console.log(putRes.error.message);
  return;
}
console.log(putRes.value);
```

### <a name="get"></a>get

```js
import { get } from '@synonymdev/react-native-pubky';

const getRes = await get(
  'pubky://z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty/pub/synonym.to' // URL
);
if (getRes.isErr()) {
  console.log(getRes.error.message);
  return;
}
console.log(getRes.value);
```

### <a name="list"></a>list

```js
import { list } from '@synonymdev/react-native-pubky';

const listRes = await list(
  'pubky://z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty/pub/' // URL
);
if (listRes.isErr()) {
  console.log(listRes.error.message);
  return;
}
console.log(listRes.value);
```

### <a name="deleteFile"></a>deleteFile

```js
import { deleteFile } from '@synonymdev/react-native-pubky';

const deleteFileRes = await deleteFile(
  'pubky://z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty/pub/', // URL
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Secret Key
  'my-app.example' // Client ID
);
if (deleteFileRes.isErr()) {
  console.log(deleteFileRes.error.message);
  return;
}
console.log(deleteFileRes.value);
```

### <a name="generateSecretKey"></a>generateSecretKey

```js
import { generateSecretKey } from '@synonymdev/react-native-pubky';

const generateSecretKeyRes = await generateSecretKey();
if (generateSecretKeyRes.isErr()) {
  console.log(generateSecretKeyRes.error.message);
  return;
}
console.log(generateSecretKeyRes.value);
```

### <a name="getPublicKeyFromSecretKey"></a>getPublicKeyFromSecretKey

```js
import { getPublicKeyFromSecretKey } from '@synonymdev/react-native-pubky';

const getPublicKeyFromSecretKeyRes = await getPublicKeyFromSecretKey(
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
);
if (getPublicKeyFromSecretKeyRes.isErr()) {
  console.log(getPublicKeyFromSecretKeyRes.error.message);
  return;
}
console.log(getPublicKeyFromSecretKeyRes.value);
```

### <a name="getSignupToken"></a>getSignupToken

```js
import { getSignupToken } from '@synonymdev/react-native-pubky';

const getSignupTokenRes = await getSignupToken(
  '8pinxxgqs41n4aididenw5apqp1urfmzdztr8jt4abrkdn435ewo', // Homeserver pubky
  'admin_password' // Admin Password
);
if (getSignupTokenRes.isErr()) {
  console.log(getSignupTokenRes.error.message);
  return;
}
console.log('Signup Token:', getSignupTokenRes.value);
```

### <a name="signUp"></a>signUp

```js
import { signUp } from '@synonymdev/react-native-pubky';

// Standard signup
const signUpRes = await signUp(
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Secret
  'pubky://8pinxxgqs41n4aididenw5apqp1urfmzdztr8jt4abrkdn435ewo', // Homeserver
  undefined, // Optional signup token
  'my-app.example' // Client ID
);
if (signUpRes.isErr()) {
  console.log(signUpRes.error.message);
  return;
}
console.log(signUpRes.value);

// Signup with token
const signUpWithTokenRes = await signUp(
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Secret
  'pubky://8pinxxgqs41n4aididenw5apqp1urfmzdztr8jt4abrkdn435ewo', // Homeserver
  'your_signup_token', // Optional signup token
  'my-app.example' // Client ID
);
if (signUpWithTokenRes.isErr()) {
  console.log(signUpWithTokenRes.error.message);
  return;
}
console.log(signUpWithTokenRes.value);
```

### <a name="republishHomeserver"></a>republishHomeserver

```js
import { republishHomeserver } from '@synonymdev/react-native-pubky';

const republishRes = await republishHomeserver(
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Secret Key
  'pubky://8pinxxgqs41n4aididenw5apqp1urfmzdztr8jt4abrkdn435ewo' // Homeserver
);
if (republishRes.isErr()) {
  console.log(republishRes.error.message);
  return;
}
console.log(republishRes.value); // "Homeserver republished successfully"
```

### <a name="signIn"></a>signIn

```js
import { signIn } from '@synonymdev/react-native-pubky';

const signInRes = await signIn(
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Secret Key
  'my-app.example' // Client ID
);
if (signInRes.isErr()) {
  console.log(signInRes.error.message);
  return;
}
console.log(signInRes.value);
```

### <a name="getHomeserver"></a>getHomeserver

```js
import { getHomeserver } from '@synonymdev/react-native-pubky';

const getHomeserverRes = await getHomeserver(
  'z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty' // Public Key
);
if (getHomeserverRes.isErr()) {
  console.log(getHomeserverRes.error.message);
  return;
}
console.log(getHomeserverRes.value);
```

### <a name="signOut"></a>signOut

```js
import { signOut } from '@synonymdev/react-native-pubky';

const signOutRes = await signOut(
  'grant_or_cookie_session_secret' // grant_secret or session_secret
);
if (signOutRes.isErr()) {
  console.log(signOutRes.error.message);
  return;
}
console.log(signOutRes.value);
```

### <a name="getAccount"></a>getAccount

`getAccount(grantSecret)` returns a `Result<AccountInfo>`. The Grant needs
root read access (`/:r` or `/:rw`). A path-scoped Grant receives HTTP 403.
Cookie sessions fail locally with a validation error.

```ts
const result = await getAccount(grantSecret);
if (result.isOk()) {
  const { usedBytes, quota } = result.value;
  console.log(usedBytes, quota.effective.storageQuotaMb);
} else if (result.error instanceof PubkyError) {
  console.log(result.error.transportKind, result.error.retryAfterSecs);
}
```

The account includes the bare public key (`pubky`), signup time (`createdAt`),
`disabled`, and `usedBytes` as a decimal string. `quota.effective` combines
server defaults with `quota.overrides`. Limits distinguish `unlimited` from
`megabytes` (decimal string) or `rate` (such as `100mb/m`). An absent
`allowedWritePaths` allows all paths, while an empty array allows none.

For typed APIs, `PubkyError.kind === 'transport'` includes `transportKind`
when available. A timeout does not establish whether a write succeeded.
Server errors can include `retryAfterSecs`, the server's requested delay
as a decimal string in seconds. The bridge does not retry automatically.

### <a name="listGrants"></a>listGrants

List the grants authorized for an account using a root-capability session. Each entry contains the grant ID needed by `revokeGrant` and a `kind`: `direct`, `parent`, or `child`. A child's `parent_id` is its parent's `grant_id`. A parent appears after its holder issues a child grant or reconnects.

```js
import { listGrants } from '@synonymdev/react-native-pubky';

const grantsRes = await listGrants(
  'management_grant_secret' // grant_secret for a root-capability session
);
if (grantsRes.isErr()) {
  console.log(grantsRes.error.message);
  return;
}
console.log(grantsRes.value);
// [{
//   grant_id: '01K...',
//   client_id: 'com.example.app',
//   capabilities: '/priv/example/:rw',
//   kind: 'child',
//   parent_id: '01K...',
//   issued_at: 1750000000,
//   expires_at: 1750003600
// }]
```

### <a name="revokeGrant"></a>revokeGrant

Revoke a grant by passing a `grant_id` returned by `listGrants`. A Grant session also exposes its own ID as `GrantSessionInfo.grant_id`; exclude that ID when presenting revocable grants so the caller does not revoke its management session. Revoking a parent also revokes its children. Revocation can't take back encryption keys the holder already received.

```js
import { listGrants, revokeGrant } from '@synonymdev/react-native-pubky';

async function revokeAnotherGrant(managementSession) {
  const grantsRes = await listGrants(managementSession.grant_secret);
  if (grantsRes.isErr()) {
    console.log(grantsRes.error.message);
    return;
  }

  const grantToRevoke = grantsRes.value.find(
    (grant) => grant.grant_id !== managementSession.grant_id
  );

  if (!grantToRevoke) {
    return;
  }

  const revokeRes = await revokeGrant(
    managementSession.grant_secret,
    grantToRevoke.grant_id
  );
  if (revokeRes.isErr()) {
    console.log(revokeRes.error.message);
    return;
  }
  console.log(revokeRes.value);
}
```

### <a name="dispatch"></a>Pubky Dispatch enrollment

An app such as Bitkit can ask to enroll in Pubky Dispatch (for Paykit) through a shared-secret
`signin_grant` link that carries `x-pubky-dispatch-request`, `x-pubky-dispatch-claim` and,
for an identity's first enrollment, `x-pubky-dispatch-origin`. The signer app reviews and
approves it with these calls; approving posts the signed approval for the app, then grants
exactly the reviewed capabilities.

```js
import {
  isDispatchEnrollmentUrl,
  dispatchReviewRequest,
  dispatchApproveRequest,
  dispatchResume,
  dispatchInstallId,
  dispatchRestore,
  dispatchTakeOverSigning,
  dispatchEnrolledApps,
  dispatchNameApp,
  dispatchAppEnrolled,
  dispatchRevokeApp,
  dispatchRefusal,
  dispatchPending,
} from '@synonymdev/react-native-pubky';

if (isDispatchEnrollmentUrl(authUrl)) {
  // Before unlocking the identity key: what approving grants. An empty storeKey reviews
  // with no store yet.
  const review = await dispatchReviewRequest(authUrl, publicKey, storeDir, storeKey);
  if (review.isErr()) throw review.error; // show why, approve nothing
  // Approved before, and the answer is sent: nothing to confirm, back to the app.
  if (review.value.approvalSent) return;
  // Show review.value (permissions, keyed scopes, grant paths, the Homeserver capabilities,
  // Dispatch, and whether it renews the app's access) and wait for the user.
  if (!(await userConfirms(review.value))) return;
  // The first approval needs a store key: generate it once and keep it in device-only storage.
  if (!storeKey) storeKey = await createAndSaveStoreKey(); // e.g. with generateSecretKey
  // After the user confirms: one native call that can't be stopped; only its result settles it.
  const approved = await dispatchApproveRequest(authUrl, secretKey, storeDir, storeKey, review.value);
  if (approved.isErr()) {
    const refusal = dispatchRefusal(approved.error); // refused for good, e.g. 'no-dispatch'
    if (refusal === 'account-lost') offerToSetUpAgain(); // as at startup, see below
    // Any other refusal, e.g. 'label-taken' or 'link'.
    else if (refusal) showWhy(approved.error);
    // For 'unconfirmed', check the original request in the app. The grant may
    // have arrived. dispatchResume skips this approval to avoid a second grant and
    // keeps it, past its hour too, until the app is revoked.
    else if (dispatchPending(approved.error) === 'unconfirmed') tellToCheckTheApp(review.value.clientId);
    // 'retry' and 'clock' can resume within the original approval window.
    // Show why for those too, and for an error without a code.
    else showWhy(approved.error);
  }
  await saveInstallId(approved.isOk());
}

// Only a call that succeeded replaces the ID saved before. After any other, identity.json may still name
// the one from before, and dispatchRestore needs that one. Returns whether the ID could be read.
async function saveInstallId(succeeded) {
  const installId = await dispatchInstallId(secretKey, storeDir, storeKey);
  if (installId.isErr()) return false; // e.g. 'retry' while another call signs
  // Without an ID this install signed nothing yet: the one saved before stays.
  if (installId.value && (succeeded || !saved.installId)) {
    saved = await save({ ...saved, installId: installId.value });
  }
  return true;
}

// At startup with the key unlocked. A restore or take-over was interrupted, or the user hasn't seen yet
// how it ended: that comes first. `callToSign` and `showHowItEnded` are shown further below. After an
// error `restoring` stays set, and the next start tries again.
const restored = saved.restoring ? await callToSign(restore) : undefined;
// Resume work the signer has kept, before anything waits for the user to see how the restore ended: a
// kept approval has only its hour. A result alone doesn't say that all went well: `due` says why other
// work than the approvals isn't done.
const resumed = await dispatchResume(secretKey, storeDir, storeKey);
const due = resumed.isErr() ? resumed.error : resumed.value.due;
await saveInstallId(due === null);
// An approval that ended is named only this once.
const stopped = due && dispatchRefusal(due);
for (const { clientId, outcome, error } of resumed.isOk() ? resumed.value.approvals : []) {
  if (outcome === 'unconfirmed') tellToCheckTheApp(clientId); // as above, at each start within its hour
  if (outcome !== 'dropped') continue;
  // The signer stopped for all of them, and the one that found that out has the code of `due` too. What it
  // says comes first, see below: until the user did that, signing in from the app again would be refused.
  if (stopped && (!error || dispatchRefusal(error) === stopped)) tellThatItEnded(clientId);
  // e.g. 'label-taken' or 'update-required', and none when the hour of the approval was over.
  else tellToSignInAgain(clientId, error && dispatchRefusal(error));
}
if (restored) await showHowItEnded(restored);
// Say what was refused. 'other-signer' comes back at each start: why the restore was refused goes first.
const errors = [due, restored?.answer.isErr() && restored.answer.error];
if (stopped === 'other-signer') errors.reverse();
const refused = errors.find((error) => error && dispatchRefusal(error));
const refusal = refused && dispatchRefusal(refused);
const toldOfOther = restored?.answer.isOk() && restored.answer.value.state === 'other';
// 'update-required' and 'store' last until the user does something. Others, like 'restore', can clear up.
if (refusal === 'update-required') tellToUpdateTheApp(); // keep `storeDir` and `storeKey`
else if (refusal === 'store') {
  // Saved before the store goes: if the app is closed meanwhile, the next start goes on with the restore.
  saved = await save({ ...saved, restoring: true });
  await startWithANewStore(); // an empty folder, a new `storeKey`, then `signHere(restore)`
} else if (refusal === 'account-lost') offerToSetUpAgain(); // `signHere(setUpAgain)` once the user asks for it
// e.g. 'restore' or 'other-signer', see below. After the answer 'other' the user knows about the other device.
else if (refusal && !(refusal === 'other-signer' && toldOfOther)) showWhy(refused);
```

When the user revokes access, save the identity and the exact Homeserver grant IDs
they selected before making changes. Check the scope of the decision.
`dispatchRevokeApp` covers this identity's Dispatch enrollments on this device
for the supplied `clientId`. Apps supply their own client IDs. Selecting one
Homeserver grant does not authorize revoking every enrollment with that name.
An app that asks to renew its access under a new client ID stays the same app at the
Dispatch. Once the user approved that, revoking either ID disconnects the app under
both, also while the renewal is still pending. Say so before asking for confirmation.
After a restore or take-over on a new store, that is so until the app's certificate is
renewed by itself, half a year after the approval. From then on a restored device knows
the app by the older ID alone, as long as that one still has a grant: `dispatchAppEnrolled`
answers `false` for the newer ID, and the app stays enrolled when only that one is revoked.
`dispatchEnrolledApps` still lists it under the older ID, and revoking that disconnects it.

A `false` from `dispatchAppEnrolled` only covers this device. An app enrolled from another
device may keep its Dispatch access when its Homeserver grant is removed here, so warn the user
before removing it. `userConfirmsGrantRemoval` below is your app's own dialog.

```js
// Only when the confirmed scope includes those Dispatch enrollments.
const enrolled = await dispatchAppEnrolled(clientId, publicKey, storeDir, storeKey);
// Without an answer, stop here and leave the Homeserver grants alone. The app may still be enrolled,
// and its grants can be all that tells which enrollment is its own. Let the user try again.
if (enrolled.isErr()) throw enrolled.error;
if (enrolled.value) {
  // This also cancels a kept approval or finishes a kept revocation.
  const revoked = await dispatchRevokeApp(clientId, secretKey, storeDir, storeKey);
  await saveInstallId(revoked.isOk() && revoked.value);
  if (revoked.isErr()) {
    const pending = dispatchPending(revoked.error);
    // A kept revocation can finish on resume. Otherwise stop and report the error.
    if (pending !== 'retry' && pending !== 'clock') throw revoked.error;
  }
} else {
  // `false` covers this device only. Before the grant goes, warn that an app enrolled from another
  // device may keep its Dispatch access, and that the grant may be what tells which enrollment is its own.
  if (!(await userConfirmsGrantRemoval(clientId))) return;
}
// Recheck the identity, selected grant IDs and affected children before calling
// revokeGrant for the confirmed IDs. Protect the management session.
```

- `storeDir`: an absolute folder kept out of backups. The iOS module excludes it; on Android
  use a folder under `noBackupFilesDir` or leave it out of the backup rules.
- `storeKey`: 64 hex characters, generated once (for example with `generateSecretKey`) and
  kept in device-only secure storage, apart from the identity key.
- An approval already in flight can deliver a Homeserver grant that first appears in
  `listGrants` when the app uses it. `dispatchApproveRequest` returns no grant ID, so
  nothing ties that grant to the revoked approval: the user revokes it in the list like
  any other. The revoked Dispatch App ID stays revoked. Re-enrollment needs new keys.
- Never revoke by `client_id` and time alone. A replacement approved later in the
  same second can have the same `issued_at` as the old grant, even with synchronized
  clocks. A cutoff can include both. Changing the comparison to exclude that second
  can miss the old grant.
- A device whose store is new while the identity already has a Dispatch account (a reinstall,
  a new phone, a second device) can't approve or revoke enrollments: approval is refused
  with `first-account-present`. Once another app or device took over, this one is refused with
  `other-signer`.
- A first enrollment that the Dispatch didn't take is kept, with the pending code `retry`.
  `dispatchResume` goes on with it while the approval holds, and after that the next approval does.
  When the next link names another Dispatch, because the first was wrong or is gone, the review shows
  that one, and approving starts over there. As long as the approval of another app waits for the first
  one, at most its hour, the review shows that one and nothing changes. The same app on another phone
  counts as another one, and so does an app that asks again with new keys.
- `dispatchResume` names each approval it found unfinished in `approvals`, with `appId`, `clientId`,
  `outcome` and `error`:
  - `completed`: the app's grant went out.
  - `pending`: a later call goes on with it.
  - `unconfirmed`: the app may have its grant, as above. Every call within its hour says so.
  - `dropped`: it ended, and only this call says so. The user signs in from the app again, whatever
    the reason was. `error` says why, and it is `null` when the hour was over. When the signer stopped
    for all of them, `due` says why, and `error` is `null` or has the same code, such as `account-lost`:
    then the user signs in again only once that is solved.
- `due` of `dispatchResume` says why the other work isn't done: a revocation, a restore or the signer's
  own. It is `null` once that is done. `dispatchRefusal`, `dispatchPending` and `dispatchLabelHolder`
  read `error` and `due` like the error of a call. The call itself fails only when the signer can't be
  opened, and then nothing changed, or when the native library doesn't match this version, which shows
  only after it did its work.
- `first-enrollment-changed`, `first-account-present` and `other-signer` clear up only through
  `dispatchRestore` or `dispatchTakeOverSigning`, and `account-lost` only through
  `dispatchTakeOverSigning` or `dispatchRestore` with `startAgain`: say so instead of offering the
  approval again.
- `link` can also mean that the app and this signer are on versions that write the request
  differently. Both have to be on Paykit v0.2.0-rc6 or newer. An app that asks to take over signing is
  refused with it too.
- A relay on `localhost` or in a local network can't get an approval. A link is refused with `link`
  unless its relay is over HTTPS on port 443, and also when the relay's host is a private IP address. A
  host name that leads to a private address, such as `localhost`, shows only when the approval is sent:
  nothing goes to that relay, and the approval is kept for its hour with the pending code `retry`.
- A shop's label belongs to one app. A request for a label that another connected app holds is
  refused with `label-taken`, and `dispatchLabelHolder(error)` names that app: the user
  disconnects it first. It may never have used its approval, and `listGrants` doesn't show it
  then. `dispatchEnrolledApps(publicKey, storeDir, storeKey)` does. Until the Dispatch took that
  revocation, a request for the label is kept and answered with the pending code `retry`.
- After a restore or take-over without a usable signer's backup, an app that stays connected without a
  Homeserver grant has no known client ID. `dispatchEnrolledApps` and `dispatchLabelHolder` name it as
  `dispatch-app:<App ID in z-base-32>`, and `dispatchRevokeApp` takes that in place of a client ID, also
  once the client ID is known. So an app whose own client ID starts with `dispatch-app:` is refused with
  `link`, and one that another signer approved is listed by its own App ID, also in `lost` and
  `reconnect`.
  If you learn the client ID from the app itself, for example because it runs on the same device,
  save it with `dispatchNameApp(appId, clientId, publicKey, storeDir, storeKey)`. Its `appId` is the
  same ID in another form, as 32 hex characters: decode the listed one from z-base-32 and encode its 16
  bytes in hex. One revocation then covers every app of that client ID. `false` means that nothing
  changed: this device doesn't know the app or already has a client ID for it, or the app or that
  client ID is being revoked.
- An approval never replaces another app of the same client ID: the user can have the app on two
  phones. `dispatchRevokeApp` with the client ID revokes both, and with `dispatch-app:` and the `appId`
  of the review, which is in z-base-32, that one alone. That also cancels its approval while it is only
  kept.
- Save `dispatchInstallId(secretKey, storeDir, storeKey)` in device-only secure storage, beside
  `storeKey`. Read it after every `dispatchApproveRequest`, `dispatchResume`, `dispatchRestore`,
  `dispatchTakeOverSigning` and `dispatchRevokeApp`: a restore or take-over can give this install a
  new ID, also when it was interrupted, and any of the other calls may finish it.
- Replace an ID saved before only after a call that succeeded: a restore or take-over that returned
  `signing`, a revocation that returned `true`, a resume without `due`. After any other call, save the
  new ID only if there is none yet: `identity.json` may still name the one from before, and
  `dispatchRestore` needs that one.
- `dispatchInstallId` returns no ID as long as this install signed nothing for the identity, for example
  after an approval refused with `first-account-present`. The ID saved before stays then.
- If the store gets lost, an identity whose `identity.json` names the saved ID was managed by this
  install. The ID is 16 bytes in hex, `signer` in the file is base64url without padding: compare the
  bytes.
- `dispatchRestore(secretKey, storeDir, storeKey, rememberedId)` sets the signer up again after its
  store got lost, when the identity's Dispatch names the remembered ID. Otherwise it returns `other`
  and changes nothing. The connected apps stay connected as long as the signer's backup can be used.
  Without it, those stay whose certificate the Dispatch or the app's record on the Homeserver shows. It
  needs a store key: after a reinstall, generate a new one first, as for the first approval.
- `dispatchRestore(secretKey, storeDir, storeKey, rememberedId, survey, true)` is for a user who asks
  to have this device set up again. With this `startAgain` it also starts an account again that this
  install signed for and the Dispatch lost (`account-lost`), and clears an alarm (`restore`), as the
  take-over does. It never takes the identity from another device, also not from one that started the
  account a moment before: then the answer is `other`, and only the take-over goes on, once the user
  chose that.
- `confirm` means that the backup can't be used, that going on disconnects apps, and that nothing
  was changed yet. Ask the user as shown below. Afterwards `reconnect` has the client IDs of the
  apps the user must connect again. An app without an active Homeserver grant is in neither list.
- `none` means that the identity has no Dispatch enrollment, or a first one that ended before the
  Dispatch took it. There is nothing to restore or take over: the next approval enrolls the identity.
- `dispatchTakeOverSigning(secretKey, storeDir, storeKey)` has this device sign for the identity
  instead of the app or device that does now, and is otherwise like `dispatchRestore`. Call it only
  when the user asks for it: the other one stops, and two installs that take over by themselves
  would do so in turns forever.
- The refusal `account-lost` means that the identity's Dispatch lost its account for good, or went back
  to an earlier version of it, also to one from before a start that is published in `identity.json`.
  `dispatchResume` has it in `due`, and `dispatchApproveRequest` is refused with it. `dispatchRestore`
  answers it when this install was the signer, and `other` when another one was. Offer the user to start
  it again, also right after the approval: `dispatchTakeOverSigning` does so at the same Dispatch, also
  on the device that signed before, and there `dispatchRestore` with `startAgain` does it without
  displacing another device that was faster. The connected apps stay connected. Only one whose
  certificate can't be found doesn't, and `reconnect` names it. There is no `confirm` for that, because
  without the start every app stays cut off. Both ask the Dispatch themselves, so it is the same call
  whatever happened: an account that is served goes on or is taken over, and nothing starts again in an
  outage, nor while the operator of the Dispatch may still bring the account back: those answer the
  pending code `retry`. A start that was interrupted is finished by the same call or by
  `dispatchResume`, never made a second time. When it can't be finished, `dispatchResume` answers with a
  code again. After `account-lost`, because the Dispatch lost the account once more, the same call makes
  another start. After `other-signer`, because another device started it first, only the take-over goes
  on. The apps are connected again then, so it answers `confirm` before it cuts one off. Another device
  that signed before learns it with `other-signer`. After `restore`, the operator of the Dispatch has
  the account from before back, and the start isn't published in `identity.json`. This device can't sign
  for that account until another device took over or signed a new version, and `dispatchTakeOverSigning`
  answers `restore` too until then. When the Dispatch had already taken the start before that, this
  device keeps that answer, and once the signer's backup has the start, every device has it. Nothing
  else is written then, so that they go on once the operator has the later account back.
- After an interruption or a `dispatchPending` error, make the same call again: it finishes what it
  started. `dispatchResume`, `dispatchApproveRequest` and `dispatchRevokeApp` finish it too, without
  naming the apps to connect again. The install ID doesn't show that either, as it can stay the same.
  So save a flag before each `dispatchRestore` and `dispatchTakeOverSigning`, and while it is set, call
  `dispatchRestore` with the saved ID at each start, before `dispatchResume`.
- After `signing`, clear that flag only once the new ID is saved and the user saw `reconnect`: an error
  of `dispatchInstallId` can pass, so leave the rest to the next start. After `other`, `none` or a
  `confirm` that the user declined, clear it too: nothing is unfinished then, and only the user
  starts another try. When the call at the start answers `other`, a take-over was interrupted before
  it changed anything, or another device took over since. Tell the user that this device doesn't
  manage the identity.
- `due` can have the pending codes `retry` and `clock` also when no approval is kept, as when a server
  can't be reached, or when more of the signer's own work is due than one call does, such as the
  renewal of more than four certificates. Nothing is lost: call `dispatchResume` again later.
- Apart from the call at each start, don't repeat a restore or take-over by yourself after an error
  without a pending code. The refusal `restore` means that this device can't sign for the identity:
  the signer's records are damaged or hold an alarm, a file on the Homeserver can't be read or the
  Dispatch needs a newer signer. Approvals, resumes and revocations answer it too, for the signer's
  records and before the first enrollment for such a file. A Dispatch that fails for a moment can give
  the same answer to a restore or take-over, so let the user try again later.
- After the refusal `restore`, offer the user to have this device set up again first. The Dispatch or
  the Homeserver may have had an `identity.json` that contradicts the signer's records, which raises
  the alarm: `dispatchRestore` with `startAgain`, or `dispatchTakeOverSigning`, clears it, which
  acknowledges it, and checks again. It answers `restore` once more only while the Dispatch's copy
  still contradicts them. With damaged records only an empty folder and a new `storeKey` help. A signer
  backup or an `identity.json` that can't be read may come from another install: the user goes on
  there, or removes the file if no other install signs for the identity.
- `dispatchTakeOverSigning` also answers `restore` when this device's own unfinished first
  enrollment is for another Dispatch than the account. Let the user approve a request: it is
  refused with `other-signer` or `first-enrollment-changed`, and the take-over goes on after that.
- The refusal `store` can come from every call that opens the store: it was made with another key or
  is damaged, and it stays so. Go on with an empty folder and a new `storeKey`, and call
  `dispatchRestore` with the saved ID. An error without a code can clear up, as when the folder can't
  be reached.
- The refusal `update-required` means that a newer version of the signer wrote this device's records,
  the signer's backup or `identity.json`. `dispatchInstallId` and every call that signs can answer
  it. Keep `storeDir` and `storeKey`, and tell the user to update the app: the updated one makes the
  same call. A revocation can have reached the Dispatch already. It stays kept, and `dispatchResume`
  finishes it after the update. An approval gets this refusal too when a newer version connected the
  same app before: the app keeps its access, and it asks again after the update.
- Revoke an app's Homeserver grants only after `dispatchRevokeApp` returned a result or a
  `dispatchPending` error. After any other error the app can still be enrolled: let the user try again.
  After `other-signer` that can't help on this device: the user revokes the app on the device or in
  the app that manages the identity. While the account is lost, the answer is the pending code `retry`.
  While a restore or take-over is unfinished, or an app is listed by its App ID, only
  the grants tell which apps are the client's, and `dispatchAppEnrolled` answers `true` for every app.
  When the grants can't be read then, `dispatchRevokeApp` fails without a code, also where it is
  refused with `other-signer` otherwise: let the user try again.

```js
const restore = (survey) => dispatchRestore(secretKey, storeDir, storeKey, saved.installId, survey);
const setUpAgain = (survey) =>
  dispatchRestore(secretKey, storeDir, storeKey, saved.installId, survey, true);
const takeOver = (survey) => dispatchTakeOverSigning(secretKey, storeDir, storeKey, survey);

// signHere(restore) after the user signed in with the identity or restored it,
// signHere(setUpAgain) after they asked to set this device up again, which displaces no other one,
// signHere(takeOver) after they asked this device to manage it.
async function signHere(call) {
  return showHowItEnded(await callToSign(call));
}

async function callToSign(call) {
  saved = await save({ ...saved, restoring: true });
  let answer = await call();
  while (answer.isOk() && answer.value.state === 'confirm') {
    // `lost` can be empty although apps are lost: ask then too, without names.
    if (!(await userAcceptsLosing(answer.value.lost))) break; // nothing was changed
    // Asks again if the account or the apps changed meanwhile.
    answer = await call(answer.value.survey);
  }
  const idRead = await saveInstallId(answer.isOk() && answer.value.state === 'signing');
  return { answer, idRead };
}

async function showHowItEnded({ answer, idRead }) {
  if (answer.isErr()) return answer; // may be unfinished: `restoring` stays set
  const signs = answer.value.state === 'signing';
  // Both resolve once the user has seen it. If the app is closed before that, the next start shows it.
  if (signs) await showAppsToConnectAgain(answer.value.reconnect);
  // Also after a take-over that was interrupted before it changed anything: offer it again.
  if (answer.value.state === 'other') await tellThatAnotherDeviceSigns();
  // Without the new ID a later restore finds another one: `restoring` stays set for the next start.
  if (signs && !idRead) return answer;
  saved = await save({ ...saved, restoring: false });
  return answer;
}
```

### <a name="createRecoveryFile"></a>createRecoveryFile

```js
import { createRecoveryFile } from '@synonymdev/react-native-pubky';

const createRecoveryFileRes = await createRecoveryFile(
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', // Secret Key
  'passphrase' // Passphrase
);
if (createRecoveryFileRes.isErr()) {
  console.log(createRecoveryFileRes.error.message);
  return;
}
console.log(createRecoveryFileRes.value);
```

### <a name="decryptRecoveryFile"></a>decryptRecoveryFile

```js
import { decryptRecoveryFile } from '@synonymdev/react-native-pubky';

const decryptRecoveryFileRes = await decryptRecoveryFile(
  'cHVia3kub3JnL3JlY292ZXJ5CkZRt1NHIjxyTo0whSSgTgNrH56MPpGrSxvAQSE0x5FeklVJpNJqcNP4zjdwW/OpdBOsEC1qZ5MI/mcEUKFKVAEZwikdclsLZg==', // Recovery File
  'passphrase' // Passphrase
);
if (decryptRecoveryFileRes.isErr()) {
  console.log(decryptRecoveryFileRes.error.message);
  return;
}
console.log(decryptRecoveryFileRes.value);
```

### <a name="startAuthFlow"></a>startAuthFlow

Start a Grant authentication flow with requested capabilities. Returns a URL to present to the user for approval.

```js
import { startAuthFlow } from '@synonymdev/react-native-pubky';

const startRes = await startAuthFlow('/pub/att.app/:rw', 'my-app.example');
if (startRes.isErr()) {
  console.log(startRes.error.message);
  return;
}
console.log(startRes.value); // Auth URL to present to user
```

### <a name="awaitAuthApproval"></a>awaitAuthApproval

Await approval of a pending Ring auth flow. Returns session info upon approval.

```js
import { awaitAuthApproval } from '@synonymdev/react-native-pubky';

const approvalRes = await awaitAuthApproval();
if (approvalRes.isErr()) {
  console.log(approvalRes.error.message);
  return;
}
console.log(approvalRes.value);
// {
//   homeserver,
//   pubky,
//   client_id,
//   capabilities,
//   grant_id,
//   token_expires_at,
//   grant_expires_at,
//   created_at,
//   grant_secret
// }
```

### <a name="putWithSession"></a>putWithSession

Upload content to a path using session-based authentication (instead of a secret key).

```js
import { putWithSession } from '@synonymdev/react-native-pubky';

const putRes = await putWithSession(
  'pubky://z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty/pub/app/profile.json', // URL
  JSON.stringify({ name: 'Alice' }), // Content (string)
  'grant_or_cookie_session_secret' // grant_secret or session_secret
);
if (putRes.isErr()) {
  console.log(putRes.error.message);
  return;
}
console.log(putRes.value);
```

### <a name="deleteWithSession"></a>deleteWithSession

Delete content at a path using session-based authentication (instead of a secret key).

```js
import { deleteWithSession } from '@synonymdev/react-native-pubky';

const deleteRes = await deleteWithSession(
  'pubky://z4e8s17cou9qmuwen8p1556jzhf1wktmzo6ijsfnri9c4hnrdfty/pub/app/profile.json', // URL
  'grant_or_cookie_session_secret' // grant_secret or session_secret
);
if (deleteRes.isErr()) {
  console.log(deleteRes.error.message);
  return;
}
console.log(deleteRes.value);
```

## Local Installation

1. Clone & npm install:

```sh
git clone git@github.com:pubky/react-native-pubky.git && cd react-native-pubky && npm i
```

2. Delete the `rust/pubky` directory to prevent a memory error (This step will be removed once pubky is public).
3. Yarn add it to your project:

```sh
yarn add path/to/react-native-pubky
```

## Run React Native Example App

1. Run Homeserver:

```sh
cd rust/pubky/pubky-homeserver && cargo run -- --config=./src/config.toml
```

2. Run the React Native Example App:

```sh
cd example && yarn install && cd ios && pod install && cd ../ && yarn ios
```

## Download Remote Bindings

This command will download the current bindings from the [SDK repo](https://github.com/pubky/pubky-core-mobile-sdk):

```sh
npm run update-remote-bindings
```

## Setup Local Bindings

This command will download the entire Rust project if it doesn't exist and set up the bindings locally for faster iteration and testing:

```sh
npm run update-local-bindings
```

Finally, ensure that `PubkyModule.kt`, `Pubky.swift`, `Pubky.mm` & `src/index.tsx` are updated accordingly based on the changes made to the Rust files.

## License

MIT

---

## Resources

- Project created with: [create-react-native-library](https://github.com/callstack/react-native-builder-bob)
- [Building an Android App with Rust Using UniFFI](https://forgen.tech/en/blog/post/building-an-android-app-with-rust-using-uniffi)
- [Building an iOS App with Rust Using UniFFI](https://forgen.tech/en/blog/post/building-an-ios-app-with-rust-using-uniffi)
