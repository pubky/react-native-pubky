type EventCallback = (value: unknown) => void;

jest.mock('react-native', () => {
  const listeners = new Map<string, Set<EventCallback>>();
  const pubky = {
    authWithCapabilities: jest.fn(async () => [
      'false',
      'Authorization success',
    ]),
    configureClient: jest.fn(async () => undefined),
    publicList: jest.fn(async () =>
      JSON.stringify({ entries: ['/pub/example'], nextCursor: 'next' })
    ),
    publicStats: jest.fn(async () =>
      JSON.stringify({ contentLength: '9007199254740993' })
    ),
    startGrantAuthFlowWithConfig: jest.fn(async () =>
      JSON.stringify({
        authorizationUrl: 'pubkyauth://signin_grant?...',
        clientKeySecret: 'Y2xpZW50LWtleQ==',
        approvalKeySecret: 'YXBwcm92YWwta2V5',
      })
    ),
    createCustomGrantProof: jest.fn(async () =>
      JSON.stringify({ grant: 'grant-token', proof: 'proof-token' })
    ),
    verifyCustomGrantProof: jest.fn(async () =>
      JSON.stringify({
        identity: 'identity',
        clientId: 'app.example',
        clientPublicKey: 'client-key',
        grantId: 'grant-id',
        capabilities: [{ path: '/pub/example/', permission: 'r' }],
        grantIssuedAt: '1',
        grantExpiresAt: '2',
        proofIssuedAt: '1',
        nonce: 'nonce',
        dataJson: JSON.stringify({ challenge: 'abc' }),
      })
    ),
    grantEncryptionKeyScopes: jest.fn(async () => ['/priv/example/']),
    deriveGrantEncryptionKey: jest.fn(async () => 'ZW5jcnlwdGlvbi1rZXk='),
    grantSignedApproval: jest.fn(async () => 'signed-approval'),
    grantDelegationSupport: jest.fn(async () => 'supported'),
    parseAuthUrl: jest.fn(),
    getAccount: jest.fn(),
    listGrants: jest.fn(),
    dispatchReviewRequest: jest.fn(),
    dispatchApproveRequest: jest.fn(),
    dispatchResume: jest.fn(),
    dispatchAppEnrolled: jest.fn(),
    dispatchInstallId: jest.fn(),
    dispatchRestore: jest.fn(),
    dispatchTakeOverSigning: jest.fn(),
    dispatchEnrolledApps: jest.fn(),
    dispatchNameApp: jest.fn(),
    dispatchRevokeApp: jest.fn(),
    removeEventListener: jest.fn(async () => undefined),
    startStorageEventStream: jest.fn(async () => undefined),
    stopStorageEventStream: jest.fn(async () => true),
    stopAllStorageEventStreams: jest.fn(async () => '0'),
    switchNetwork: jest.fn(async () => ['false', '']),
  };

  class NativeEventEmitter {
    addListener(name: string, callback: EventCallback) {
      const callbacks = listeners.get(name) ?? new Set<EventCallback>();
      callbacks.add(callback);
      listeners.set(name, callbacks);
      return { remove: () => callbacks.delete(callback) };
    }

    removeAllListeners(name: string) {
      listeners.delete(name);
    }
  }

  return {
    NativeEventEmitter,
    NativeModules: { Pubky: pubky },
    Platform: { select: (values: { default?: string }) => values.default },
    __emit: (name: string, value: unknown) =>
      listeners.get(name)?.forEach((callback) => callback(value)),
  };
});

import { NativeModules } from 'react-native';

import {
  PubkyError,
  type PubkyStorageEvent,
  authWithCapabilities,
  configureClient,
  createCustomGrantProof,
  deriveGrantEncryptionKey,
  grantDelegationSupport,
  grantEncryptionKeyScopes,
  grantSignedApproval,
  getAccount,
  listGrants,
  dispatchApproveRequest,
  dispatchAppEnrolled,
  dispatchInstallId,
  dispatchRestore,
  dispatchTakeOverSigning,
  dispatchEnrolledApps,
  dispatchLabelHolder,
  dispatchNameApp,
  dispatchPending,
  dispatchRefusal,
  dispatchRevokeApp,
  dispatchResume,
  dispatchReviewRequest,
  isDispatchEnrollmentUrl,
  parseAuthUrl,
  publicList,
  publicStats,
  removeEventListener,
  startGrantAuthFlowWithConfig,
  startEventStream,
  stopAllEventStreams,
  switchNetwork,
  verifyCustomGrantProof,
} from '../index';

const native = NativeModules.Pubky as {
  authWithCapabilities: jest.Mock;
  configureClient: jest.Mock;
  publicList: jest.Mock;
  publicStats: jest.Mock;
  startGrantAuthFlowWithConfig: jest.Mock;
  createCustomGrantProof: jest.Mock;
  verifyCustomGrantProof: jest.Mock;
  grantEncryptionKeyScopes: jest.Mock;
  deriveGrantEncryptionKey: jest.Mock;
  grantSignedApproval: jest.Mock;
  grantDelegationSupport: jest.Mock;
  parseAuthUrl: jest.Mock;
  getAccount: jest.Mock;
  listGrants: jest.Mock;
  dispatchReviewRequest: jest.Mock;
  dispatchApproveRequest: jest.Mock;
  dispatchResume: jest.Mock;
  dispatchAppEnrolled: jest.Mock;
  dispatchInstallId: jest.Mock;
  dispatchRestore: jest.Mock;
  dispatchTakeOverSigning: jest.Mock;
  dispatchEnrolledApps: jest.Mock;
  dispatchNameApp: jest.Mock;
  dispatchRevokeApp: jest.Mock;
  removeEventListener: jest.Mock;
  startStorageEventStream: jest.Mock;
  stopStorageEventStream: jest.Mock;
  stopAllStorageEventStreams: jest.Mock;
  switchNetwork: jest.Mock;
};

const emit = (name: string, value: unknown): void => {
  const reactNativeMock = jest.requireMock('react-native') as {
    __emit(eventName: string, eventValue: unknown): void;
  };
  reactNativeMock.__emit(name, value);
};

beforeEach(() => {
  jest.clearAllMocks();
});

it('authorizes only the capabilities selected by the user', async () => {
  const result = await authWithCapabilities(
    'pubkyauth://signin_grant?caps=requested',
    'secret-key',
    '/pub/example/:r'
  );

  expect(result.isOk()).toBe(true);
  if (result.isOk()) expect(result.value).toBe('Authorization success');
  expect(native.authWithCapabilities).toHaveBeenCalledWith(
    'pubkyauth://signin_grant?caps=requested',
    'secret-key',
    '/pub/example/:r'
  );
});

it('serializes client configuration and switches networks', async () => {
  const configured = await configureClient({ requestTimeoutMs: 5_000 });
  expect(configured.isOk()).toBe(true);
  expect(native.configureClient).toHaveBeenCalledWith(
    JSON.stringify({ useTestnet: false, requestTimeoutMs: 5_000 })
  );

  const switched = await switchNetwork(true);
  expect(switched.isOk()).toBe(true);
  if (switched.isOk()) expect(switched.value).toEqual(['false', '']);
  expect(native.switchNetwork).toHaveBeenCalledWith(true);
});

it('parses list and metadata records without losing UInt64 precision', async () => {
  const listed = await publicList('pubky://user/pub/example', { limit: 10 });
  expect(listed.isOk()).toBe(true);
  if (listed.isOk()) {
    expect(listed.value).toEqual({
      entries: ['/pub/example'],
      nextCursor: 'next',
    });
  }

  const stats = await publicStats('pubky://user/pub/example');
  expect(stats.isOk()).toBe(true);
  if (stats.isOk()) {
    expect(stats.value?.contentLength).toBe('9007199254740993');
  }
});

it('reads account usage and keeps effective limits separate from overrides', async () => {
  const account = {
    pubky: 'user',
    createdAt: '2026-10-22T10:11:12.123456',
    disabled: false,
    usedBytes: '9007199254740993',
    quota: {
      effective: {
        storageQuotaMb: { kind: 'megabytes', value: '18446744073709551615' },
        rateRead: { kind: 'rate', value: '100mb/m' },
        rateWrite: { kind: 'unlimited' },
        rateReadBurst: 0,
        allowedWritePaths: [],
      },
      overrides: {},
    },
  };
  native.getAccount.mockResolvedValueOnce(JSON.stringify(account));

  const result = await getAccount('grant-secret');
  expect(native.getAccount).toHaveBeenCalledWith('grant-secret');
  expect(result.isOk() && result.value).toStrictEqual(account);
});

it('bridges Dispatch enrollment review and approval', async () => {
  const url =
    'pubkyauth://signin_grant?caps=/pub/x/:rw&x-pubky-dispatch-claim=pubky-dispatch.v1.approval&x-pubky-dispatch-request=e30';
  const review = {
    request: 'ab',
    identity: 'pubky',
    appId: 'app',
    clientId: 'to.bitkit',
    scopes: ['paykit_pay'],
    permissions: ['pay'],
    keyedScopes: [],
    grantPaths: [{ path: '/pub/paykit/', purpose: 'payments' }],
    capabilities: '/pub/x/:rw',
    dispatchOrigin: 'https://dispatch.example',
    enrolled: false,
    renews: false,
    renewsCertificate: null,
    approvalSent: false,
  };
  native.dispatchReviewRequest.mockResolvedValueOnce(JSON.stringify(review));

  expect(isDispatchEnrollmentUrl(url)).toBe(true);
  expect(
    isDispatchEnrollmentUrl('pubkyauth://signin_grant?caps=/pub/x/:rw')
  ).toBe(false);
  const reviewed = await dispatchReviewRequest(url, 'pubky', '/store', 'key');
  expect(native.dispatchReviewRequest).toHaveBeenCalledWith(
    url,
    'pubky',
    '/store',
    'key'
  );
  expect(reviewed.isOk() && reviewed.value).toStrictEqual(review);
  expect(isDispatchEnrollmentUrl(`https://x.example/${url.slice(12)}`)).toBe(
    false
  );
  native.dispatchApproveRequest.mockResolvedValueOnce(null);
  const approved = await dispatchApproveRequest(
    url,
    'secret',
    '/store',
    'key',
    review
  );
  // The whole review the user confirmed, a renewal included, goes to native.
  expect(native.dispatchApproveRequest).toHaveBeenCalledWith(
    url,
    'secret',
    '/store',
    'key',
    JSON.stringify(review)
  );
  const renewal = { ...review, renews: true, renewsCertificate: 'ab' };
  native.dispatchApproveRequest.mockResolvedValueOnce(null);
  await dispatchApproveRequest(url, 'secret', '/store', 'key', renewal);
  expect(
    JSON.parse(native.dispatchApproveRequest.mock.calls.at(-1)[4])
  ).toMatchObject({ renews: true, renewsCertificate: 'ab' });
  expect(approved.isOk()).toBe(true);
  // The grant may have arrived: the host must not take this for a plain failure.
  native.dispatchApproveRequest.mockRejectedValueOnce(
    new Error(
      JSON.stringify({
        kind: 'state',
        operation: 'dispatchApproveRequest',
        message: 'dispatch-pending/unconfirmed: check the app',
      })
    )
  );
  const unconfirmed = await dispatchApproveRequest(
    url,
    'secret',
    '/store',
    'key',
    review
  );
  expect(unconfirmed.isErr() && dispatchPending(unconfirmed.error)).toBe(
    'unconfirmed'
  );
});

it('names each approval that a resume found and what is still due', async () => {
  const taken = 'dispatch-refused/label-taken: shop.example';
  const clock = 'dispatch-pending/clock: signer: the clock is off';
  const other = 'dispatch-refused/other-signer: signer: not named';
  const approval = (clientId: string, outcome: string, error?: string) => ({
    appId: 'y1a',
    clientId,
    outcome,
    error: error ?? null,
  });
  const resumed = {
    approvals: [
      approval('done.example', 'completed'),
      approval('other.example', 'dropped', taken),
      approval('late.example', 'dropped'),
      approval('waits.example', 'pending', clock),
      approval('sent.example', 'unconfirmed'),
    ],
    due: other,
  };
  const done = { approvals: [], due: null };
  native.dispatchResume
    .mockResolvedValueOnce(JSON.stringify(resumed))
    .mockResolvedValueOnce(JSON.stringify(done));

  const answer = await dispatchResume('secret', '/store', 'key');
  const through = await dispatchResume('secret', '/store', 'key');

  expect(native.dispatchResume).toHaveBeenCalledWith('secret', '/store', 'key');
  expect(answer.isOk() && answer.value).toStrictEqual(resumed);
  expect(through.isOk() && through.value).toStrictEqual(done);

  // The strings carry the codes that a failed call has in its message.
  expect(dispatchRefusal(taken)).toBe('label-taken');
  expect(dispatchLabelHolder(taken)).toBe('shop.example');
  expect(dispatchPending(taken)).toBeUndefined();
  expect(dispatchPending(clock)).toBe('clock');
  expect(dispatchRefusal(clock)).toBeUndefined();
  expect(dispatchRefusal(other)).toBe('other-signer');
  expect(dispatchLabelHolder(other)).toBeUndefined();
  expect(dispatchRefusal('signer: network down')).toBeUndefined();
});

it('fails for the answer of a library that only counts approvals', async () => {
  const answers = [0, 2, '0', '2', null, '{}', '{"approvals":[]}'];
  for (const answer of [...answers, '{"approvals":1,"due":null}']) {
    native.dispatchResume.mockResolvedValueOnce(answer);
    const resumed = await dispatchResume('secret', '/store', 'key');

    const error = resumed.isErr() ? resumed.error : undefined;
    expect(error).toMatchObject({ operation: 'dispatchResume' });
    expect(error?.message).toContain('native library');
    // Nothing that passes, nor that the user can do something about.
    expect(error && dispatchPending(error)).toBeUndefined();
    expect(error && dispatchRefusal(error)).toBeUndefined();
  }
});

it('preserves the cause of a transport failure', async () => {
  native.getAccount.mockRejectedValueOnce(
    new Error(
      JSON.stringify({ kind: 'transport', transportKind: 'tlsVerification' })
    )
  );
  const result = await getAccount('grant-secret');
  expect(result.isErr() && result.error).toMatchObject({
    kind: 'transport',
    operation: 'getAccount',
    transportKind: 'tlsVerification',
  });
});

it.each(['0', '18446744073709551615'])(
  'preserves a server retry delay of %s seconds',
  async (retryAfterSecs) => {
    native.publicList.mockRejectedValueOnce(
      new Error(JSON.stringify({ kind: 'server', status: 429, retryAfterSecs }))
    );
    const result = await publicList('pubky://user/pub/example');
    expect(result.isErr() && result.error).toMatchObject({
      kind: 'server',
      status: 429,
      retryAfterSecs,
    });
    expect(native.publicList).toHaveBeenCalledTimes(1);
  }
);

it('decodes structured native failures into PubkyError', async () => {
  native.publicList.mockRejectedValueOnce(
    new Error(
      JSON.stringify({
        kind: 'server',
        operation: 'publicList',
        status: 503,
        message: 'Homeserver unavailable',
      })
    )
  );

  const result = await publicList('pubky://user/pub/example');
  expect(result.isErr()).toBe(true);
  if (result.isErr()) {
    expect(result.error).toBeInstanceOf(PubkyError);
    if (!(result.error instanceof PubkyError)) return;
    expect(result.error.kind).toBe('server');
    expect(result.error.status).toBe(503);
    expect(result.error.retryAfterSecs).toBeUndefined();
    expect(result.error).toMatchObject({
      kind: 'server',
      operation: 'publicList',
      status: 503,
      message: 'Homeserver unavailable',
    });
  }
});

it('routes storage events with nullable hashes to only the matching subscription', async () => {
  const onEvent = jest.fn();
  const started = await startEventStream(
    { users: [{ publicKey: 'user' }] },
    { onEvent }
  );
  expect(started.isOk()).toBe(true);
  if (!started.isOk()) return;

  emit('PubkyStorageEvent', {
    subscriptionId: 'different-subscription',
    event: { eventType: 'PUT', resource: '/pub/ignored', cursor: '1' },
  });
  const deletion: PubkyStorageEvent = {
    eventType: 'DEL',
    resource: '/pub/example',
    cursor: '2',
    contentHash: null,
  };
  emit('PubkyStorageEvent', {
    subscriptionId: started.value.id,
    event: deletion,
  });

  expect(onEvent).toHaveBeenCalledTimes(1);
  expect(onEvent).toHaveBeenCalledWith(deletion);
  expect(native.startStorageEventStream).toHaveBeenCalledWith(
    JSON.stringify({
      paths: [],
      live: false,
      reverse: false,
      users: [{ publicKey: 'user' }],
    }),
    started.value.id
  );
});

it('stops only the stream that was still opening during stop-all', async () => {
  const opening = Promise.withResolvers<void>();
  native.startStorageEventStream.mockReturnValueOnce(opening.promise);
  const user = { publicKey: 'user' };
  const config = { users: [user], paths: ['/pub/example'], live: true };
  const pending = startEventStream(config, { onEvent: jest.fn() });

  const stopping = Promise.withResolvers<string>();
  native.stopAllStorageEventStreams.mockReturnValueOnce(stopping.promise);
  const stop = stopAllEventStreams();
  const onEvent = jest.fn();
  const replacement = startEventStream(config, { onEvent });
  user.publicKey = 'other';
  config.paths[0] = '/pub/other';
  config.live = false;
  expect(native.startStorageEventStream).toHaveBeenCalledTimes(1);

  stopping.resolve('0');
  const stopped = await stop;
  if (stopped.isErr()) throw stopped.error;
  expect(native.stopStorageEventStream).not.toHaveBeenCalled();

  const current = await replacement;
  expect(native.startStorageEventStream).toHaveBeenCalledTimes(2);
  if (current.isErr()) throw current.error;

  expect(native.startStorageEventStream).toHaveBeenNthCalledWith(
    2,
    JSON.stringify({
      paths: ['/pub/example'],
      live: true,
      reverse: false,
      users: [{ publicKey: 'user' }],
    }),
    current.value.id
  );

  opening.resolve();
  const late = await pending;
  if (late.isErr()) throw late.error;
  expect(native.stopStorageEventStream.mock.calls).toEqual([[late.value.id]]);

  const event: PubkyStorageEvent = {
    eventType: 'DEL',
    resource: '/pub/example',
    cursor: '1',
    contentHash: null,
  };
  emit('PubkyStorageEvent', { subscriptionId: current.value.id, event });
  expect(onEvent).toHaveBeenCalledWith(event);
  await current.value.remove();
});

it('waits for all overlapping stops and skips a cancelled start', async () => {
  const first = Promise.withResolvers<string>();
  native.stopAllStorageEventStreams
    .mockReturnValueOnce(first.promise)
    .mockRejectedValueOnce(new Error('stop failed'));
  const config = { users: [{ publicKey: 'user' }] };
  const stop = stopAllEventStreams();
  const cancelled = startEventStream(config, { onEvent: jest.fn() });
  const laterStop = stopAllEventStreams();
  const replacement = startEventStream(config, { onEvent: jest.fn() });

  expect((await laterStop).isErr()).toBe(true);
  expect(native.startStorageEventStream).not.toHaveBeenCalled();

  first.resolve('0');
  await stop;
  await cancelled;
  const current = await replacement;
  if (current.isErr()) throw current.error;
  expect(native.startStorageEventStream).toHaveBeenCalledTimes(1);
  expect(native.startStorageEventStream).toHaveBeenCalledWith(
    expect.any(String),
    current.value.id
  );
  await current.value.remove();
});

it('removes the native legacy listener as well as JavaScript listeners', async () => {
  const result = await removeEventListener();
  expect(result.isOk()).toBe(true);
  expect(native.removeEventListener).toHaveBeenCalledTimes(1);
});

it('serializes signed Grant flow configuration and preserves resumable state', async () => {
  const result = await startGrantAuthFlowWithConfig({
    capabilities: '/priv/example/:re',
    clientId: 'app.example',
    approvalFormat: 'signedApprovalV1',
  });

  expect(result.isOk()).toBe(true);
  if (result.isOk()) {
    expect(result.value.approvalKeySecret).toBe('YXBwcm92YWwta2V5');
  }
  expect(native.startGrantAuthFlowWithConfig).toHaveBeenCalledWith(
    JSON.stringify({
      capabilities: '/priv/example/:re',
      clientId: 'app.example',
      approvalFormat: 'signedApprovalV1',
    })
  );
});

it('bridges Pubky 0.16 Grant proof and encryption-key APIs', async () => {
  const created = await createCustomGrantProof('session', {
    challenge: 'abc',
  });
  expect(created.isOk()).toBe(true);
  expect(native.createCustomGrantProof).toHaveBeenCalledWith(
    'session',
    JSON.stringify({ challenge: 'abc' })
  );

  const verified = await verifyCustomGrantProof(
    { grant: 'grant-token', proof: 'proof-token' },
    45
  );
  expect(verified.isOk()).toBe(true);
  if (verified.isOk()) {
    expect(verified.value.data).toEqual({ challenge: 'abc' });
    expect(verified.value.grantExpiresAt).toBe('2');
  }
  expect(native.verifyCustomGrantProof).toHaveBeenCalledWith(
    JSON.stringify({ grant: 'grant-token', proof: 'proof-token' }),
    45
  );

  const scopes = await grantEncryptionKeyScopes('session');
  const key = await deriveGrantEncryptionKey('session', '/priv/example/a');
  const approval = await grantSignedApproval('session');
  expect(scopes.isOk() && scopes.value).toEqual(['/priv/example/']);
  expect(key.isOk() && key.value).toBe('ZW5jcnlwdGlvbi1rZXk=');
  expect(approval.isOk() && approval.value).toBe('signed-approval');
});

it('narrows parent grant requests', async () => {
  native.parseAuthUrl.mockResolvedValueOnce([
    'false',
    JSON.stringify({
      kind: 'parent_grant',
      relay: 'http://localhost:15412/inbox',
      capabilities: [{ path: '/priv/', permission: 'rwe' }],
      client_id: 'pubky-accounts',
      client_public_key: 'holder-key',
      ephemeral_public_key: 'epk',
    }),
  ]);

  const parsed = await parseAuthUrl('pubkyauth://parent_grant?...');
  if (parsed.isErr() || parsed.value.kind !== 'parent_grant') {
    throw new Error('expected a parent grant');
  }
  expect(parsed.value.client_public_key).toBe('holder-key');
  expect(parsed.value.secret).toBeUndefined();
});

it('bridges grantDelegationSupport', async () => {
  const result = await grantDelegationSupport('user-key');

  expect(native.grantDelegationSupport).toHaveBeenCalledWith('user-key');
  expect(result.isOk() && result.value).toBe('supported');
});

it('decodes credentialRefresh and oversized grant list errors', async () => {
  native.listGrants
    .mockRejectedValueOnce(
      new Error(JSON.stringify({ kind: 'credentialRefresh', status: 401 }))
    )
    .mockRejectedValueOnce(
      new Error(
        JSON.stringify({
          kind: 'oversized',
          limit: '18446744073709551615',
          response: 'grant list',
        })
      )
    );

  const refresh = await listGrants('root-secret');
  const oversized = await listGrants('root-secret');

  expect(refresh.isErr() && refresh.error).toMatchObject({
    kind: 'credentialRefresh',
    status: 401,
  });
  expect(oversized.isErr() && oversized.error).toMatchObject({
    kind: 'oversized',
    limit: '18446744073709551615',
    response: 'grant list',
  });
});

it('keeps the error kind of a failed event stream', async () => {
  const onError = jest.fn();
  const started = await startEventStream(
    { users: [{ publicKey: 'user' }] },
    { onEvent: jest.fn(), onError }
  );
  if (!started.isOk()) throw started.error;

  emit('PubkyStorageEventError', {
    subscriptionId: started.value.id,
    message: JSON.stringify({ kind: 'oversized', limit: '65536' }),
  });

  expect(onError.mock.calls[0][0]).toMatchObject({
    kind: 'oversized',
    limit: '65536',
  });
});

it('returns the signer ID of this install, or none before the first approval', async () => {
  native.dispatchInstallId
    .mockResolvedValueOnce('ab'.repeat(16))
    .mockResolvedValueOnce(null);

  const saved = await dispatchInstallId('secret', '/store', 'key');
  const none = await dispatchInstallId('secret', '/store', '');

  expect(native.dispatchInstallId).toHaveBeenNthCalledWith(
    1,
    'secret',
    '/store',
    'key'
  );
  expect(saved.isOk() && saved.value).toBe('ab'.repeat(16));
  expect(none.isOk()).toBe(true);
  expect(none.isOk() && none.value).toBeUndefined();
});

it('restores the signer this install was and names the apps to connect again', async () => {
  native.dispatchRestore
    .mockResolvedValueOnce('{"state":"other","reconnect":[]}')
    .mockResolvedValueOnce('{"state":"signing","reconnect":["to.bitkit"]}')
    .mockRejectedValueOnce(new Error('dispatch-refused/restore: records'))
    .mockRejectedValueOnce(new Error('dispatch-refused/store: wrong key'))
    .mockRejectedValueOnce(new Error('dispatch-refused/update-required: x'))
    .mockRejectedValueOnce(new Error('dispatch-refused/account-lost: x'));

  const other = await dispatchRestore('secret', '/store', 'key', undefined);
  const restored = await dispatchRestore('secret', '/store', 'key', 'id');
  const failed = await dispatchRestore('secret', '/store', 'key', 'id');
  const closed = await dispatchRestore('secret', '/store', 'key', 'id');
  const newer = await dispatchRestore('secret', '/store', 'key', 'id');
  const lost = await dispatchRestore('secret', '/store', 'key', 'id');

  expect(native.dispatchRestore.mock.calls.slice(0, 2)).toEqual([
    ['secret', '/store', 'key', null, null, false],
    ['secret', '/store', 'key', 'id', null, false],
  ]);
  expect(other.isOk() && other.value).toEqual({
    state: 'other',
    reconnect: [],
  });
  expect(restored.isOk() && restored.value).toEqual({
    state: 'signing',
    reconnect: ['to.bitkit'],
  });
  expect(failed.isErr() && dispatchRefusal(failed.error)).toBe('restore');
  expect(closed.isErr() && dispatchRefusal(closed.error)).toBe('store');
  expect(newer.isErr() && dispatchRefusal(newer.error)).toBe('update-required');
  expect(lost.isErr() && dispatchRefusal(lost.error)).toBe('account-lost');
});

it('takes signing over and names the apps to connect again', async () => {
  native.dispatchTakeOverSigning
    .mockResolvedValueOnce('{"state":"signing","reconnect":["to.bitkit"]}')
    .mockRejectedValueOnce(new Error('dispatch-pending/retry: offline'));

  const taken = await dispatchTakeOverSigning('secret', '/store', 'key');
  const failed = await dispatchTakeOverSigning('secret', '/store', 'key');

  expect(native.dispatchTakeOverSigning.mock.calls[0]).toEqual([
    'secret',
    '/store',
    'key',
    null,
  ]);
  expect(taken.isOk() && taken.value).toEqual({
    state: 'signing',
    reconnect: ['to.bitkit'],
  });
  expect(failed.isErr() && dispatchPending(failed.error)).toBe('retry');
});

it('says which apps would be lost and passes the answer of the user on', async () => {
  const question =
    '{"state":"confirm","reconnect":[],"lost":["shop.example"],"survey":"c0de"}';
  native.dispatchRestore.mockResolvedValueOnce(question);
  native.dispatchTakeOverSigning.mockResolvedValueOnce(question);

  const restore = await dispatchRestore('secret', '/store', 'key', 'id');
  const takeOver = await dispatchTakeOverSigning('secret', '/store', 'key');

  for (const asked of [restore, takeOver]) {
    if (asked.isErr() || asked.value.state !== 'confirm') {
      throw new Error('expected a question');
    }
    expect(asked.value.lost).toEqual(['shop.example']);
    expect(asked.value.survey).toBe('c0de');
  }

  native.dispatchRestore.mockResolvedValueOnce('{}');
  native.dispatchTakeOverSigning.mockResolvedValueOnce('{}');
  await dispatchRestore('secret', '/store', 'key', 'id', 'c0de', true);
  await dispatchTakeOverSigning('secret', '/store', 'key', 'c0de');

  expect(native.dispatchRestore).toHaveBeenLastCalledWith(
    'secret',
    '/store',
    'key',
    'id',
    'c0de',
    true
  );
  expect(native.dispatchTakeOverSigning).toHaveBeenLastCalledWith(
    'secret',
    '/store',
    'key',
    'c0de'
  );
});

it('lists the enrolled apps and names the one that holds a shop label', async () => {
  native.dispatchEnrolledApps.mockResolvedValueOnce(['shop.example']);

  const enrolled = await dispatchEnrolledApps('pk', '/store', 'key');

  expect(native.dispatchEnrolledApps).toHaveBeenCalledWith(
    'pk',
    '/store',
    'key'
  );
  expect(enrolled.isOk() && enrolled.value).toEqual(['shop.example']);

  const taken = (holder: string) => ({
    message: `dispatch-refused/label-taken: ${holder}`,
  });
  expect(dispatchRefusal(taken('shop.example'))).toBe('label-taken');
  expect(dispatchLabelHolder(taken('shop.example'))).toBe('shop.example');
  expect(dispatchLabelHolder(taken('dispatch-app:y1a'))).toBe(
    'dispatch-app:y1a'
  );
  // An app chooses its client ID.
  expect(dispatchLabelHolder(taken('shop\r\nexample'))).toBe('shop\r\nexample');
  expect(dispatchRefusal(taken(''))).toBe('label-taken');
  expect(dispatchLabelHolder(taken(''))).toBeUndefined();
  expect(
    dispatchLabelHolder({ message: 'dispatch-refused/request: x' })
  ).toBeUndefined();
});

it('gives an app known by its App ID a client ID', async () => {
  const appId = '07'.repeat(16);
  native.dispatchNameApp
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false)
    .mockRejectedValueOnce(new Error('not an App ID in hex'));

  const name = () => dispatchNameApp(appId, 'bitkit.to', 'pk', '/store', 'key');
  const [saved, unchanged, failed] = [await name(), await name(), await name()];

  expect(native.dispatchNameApp).toHaveBeenCalledWith(
    appId,
    'bitkit.to',
    'pk',
    '/store',
    'key'
  );
  expect(saved.isOk() && saved.value).toBe(true);
  expect(unchanged.isOk() && unchanged.value).toBe(false);
  expect(failed.isErr() && failed.error.message).toContain('not an App ID');
});

it('bridges Dispatch app revocation and reads refusal codes', async () => {
  native.dispatchAppEnrolled.mockResolvedValueOnce(true);
  native.dispatchRevokeApp.mockResolvedValueOnce(true);

  const enrolled = await dispatchAppEnrolled('bitkit', 'pk', '/store', '');
  const revoked = await dispatchRevokeApp('bitkit', 'secret', '/store', 'key');

  expect(native.dispatchAppEnrolled).toHaveBeenCalledWith(
    'bitkit',
    'pk',
    '/store',
    ''
  );
  expect(enrolled.isOk() && enrolled.value).toBe(true);
  expect(native.dispatchRevokeApp).toHaveBeenCalledWith(
    'bitkit',
    'secret',
    '/store',
    'key'
  );
  expect(revoked.isOk() && revoked.value).toBe(true);
  expect(
    dispatchRefusal({
      message: 'dispatch-refused/no-dispatch: the request names no Dispatch',
    })
  ).toBe('no-dispatch');
  expect(
    dispatchRefusal({
      message: 'dispatch-refused/first-account-present: signer',
    })
  ).toBe('first-account-present');
  expect(
    dispatchRefusal({ message: 'dispatch-refused/other-signer: signer' })
  ).toBe('other-signer');
  expect(
    dispatchRefusal({
      message: 'dispatch-refused/first-enrollment-changed: signer',
    })
  ).toBe('first-enrollment-changed');
  expect(dispatchRefusal({ message: 'dispatch-refused/new-thing: x' })).toBe(
    undefined
  );
  expect(dispatchRefusal({ message: 'network down' })).toBe(undefined);
  // A code quoted inside another error (here a store path) is no status.
  expect(
    dispatchPending({
      message: 'cannot exclude /x/dispatch-pending/retry: store from backup',
    })
  ).toBe(undefined);
  expect(
    isDispatchEnrollmentUrl(
      'pubkyring://signin_grant?x-pubky-dispatch-request=e30'
    )
  ).toBe(true);
});

it('matches Dispatch links the way the native parser reads them', () => {
  const marker = 'x-pubky-dispatch-request=e30';
  expect(isDispatchEnrollmentUrl(`PUBKYAUTH://signin_grant?${marker}`)).toBe(
    true
  );
  // A line break inside, as a wrapped paste may carry.
  expect(
    isDispatchEnrollmentUrl(
      `pubky\nauth://signin_grant?x-pubky-dispatch-\r\nrequest=e30`
    )
  ).toBe(true);
  // Leading spaces and a trailing newline, as a pasted or scanned link may carry.
  expect(
    isDispatchEnrollmentUrl(`  \tpubkyauth://signin_grant?${marker}\n`)
  ).toBe(true);
  expect(
    isDispatchEnrollmentUrl(
      'pubkyauth://signin_grant?x%2Dpubky%2Ddispatch%2Drequest=e30'
    )
  ).toBe(true);
  expect(
    isDispatchEnrollmentUrl(
      `pubkyauth://signin_grant?x-success=${encodeURIComponent(
        `https://a.example/?${marker}`
      )}`
    )
  ).toBe(false);
  expect(isDispatchEnrollmentUrl(`pubkyauth://signin_grant#${marker}`)).toBe(
    false
  );
  expect(
    dispatchPending({ message: 'dispatch-pending/clock: signer: refused' })
  ).toBe('clock');
  expect(
    dispatchPending({ message: 'dispatch-pending/unconfirmed: check the app' })
  ).toBe('unconfirmed');
  for (const message of [
    'server: dispatch-pending/unconfirmed: error',
    'dispatch-pending/unconfirmed-extra: error',
    'dispatch-refused/unconfirmed: error',
    'dispatch-pending/unconfirmed',
  ]) {
    expect(dispatchPending({ message })).toBeUndefined();
  }
  expect(dispatchPending({ message: 'dispatch-refused/request: signer' })).toBe(
    undefined
  );
  const quoted = {
    message:
      'dispatch-pending/retry: signer: server said dispatch-refused/link: no',
  };
  expect([dispatchPending(quoted), dispatchRefusal(quoted)]).toEqual([
    'retry',
    undefined,
  ]);
});
