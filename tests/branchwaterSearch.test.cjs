const assert = require('node:assert/strict');
const test = require('node:test');
const axios = require('axios');

require('ts-node').register({
  transpileOnly: true,
  compilerOptions: { module: 'CommonJS' },
});

const { searchBranchwater } = require('../src/utils/branchwaterSearch');

const SEARCH_URL = 'https://example.test/api/services/branchwater/';
const JOB_ID = '829fc951-6fe1-4d02-b709-9bacd75f7f80';
const STATUS_URL = `${SEARCH_URL}status/${JOB_ID}/`;
const RESULTS_URL = `${SEARCH_URL}results/${JOB_ID}/`;
const PAYLOAD = { signatures: '{"mins":[18446744073709551]}' };
const ROWS = [{ acc: 'ERR123456', containment: 0.85, cANI: 0.98 }];

function submission(overrides = {}) {
  return {
    data: {
      job_id: JOB_ID,
      status: 'QUEUED',
      status_url: STATUS_URL,
      results_url: RESULTS_URL,
      ...overrides,
    },
  };
}

function status(state, overrides = {}) {
  return {
    data: {
      job_id: JOB_ID,
      status: state,
      results_url: ['SUCCESS', 'NO_RESULTS'].includes(state)
        ? RESULTS_URL
        : null,
      reason: null,
      ...overrides,
    },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function mockRequests(t, replies) {
  const calls = [];
  const originalAdapter = axios.defaults.adapter;
  axios.defaults.adapter = async (config) => {
    calls.push(config);
    assert.ok(replies.length, `Unexpected ${config.method} ${config.url}`);
    const next = replies.shift();
    const reply = typeof next === 'function' ? await next(config) : next;
    const response = {
      config,
      status: reply.status ?? 200,
      data: reply.data,
      headers: {},
      statusText: '',
    };
    if (config.validateStatus && !config.validateStatus(response.status)) {
      throw new axios.AxiosError(
        `Request failed with status code ${response.status}`,
        'ERR_BAD_RESPONSE',
        config,
        undefined,
        response
      );
    }
    return response;
  };
  t.after(() => {
    axios.defaults.adapter = originalAdapter;
  });
  return calls;
}

function options(controller = new AbortController(), extra = {}) {
  return { signal: controller.signal, pollIntervalMs: 0, ...extra };
}

function isCancellation(error) {
  return axios.isCancel(error) || error.name === 'AbortError';
}

test('keeps legacy responses compatible and preserves signature text', async (t) => {
  const calls = mockRequests(t, [{ data: ROWS }]);
  const controller = new AbortController();

  assert.deepEqual(
    await searchBranchwater(SEARCH_URL, PAYLOAD, options(controller)),
    ROWS
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'post');
  assert.equal(calls[0].url, SEARCH_URL);
  assert.deepEqual(JSON.parse(calls[0].data), PAYLOAD);
  assert.equal(calls[0].signal, controller.signal);
});

test('polls a queued job and fetches the terminal response results URL', async (t) => {
  const publishedResultsUrl = `${RESULTS_URL}?version=2`;
  const calls = mockRequests(t, [
    { status: 202, data: submission() },
    { data: status('QUEUED') },
    { data: status('RUNNING') },
    { data: status('SUCCESS', { results_url: publishedResultsUrl }) },
    { data: ROWS },
  ]);
  const states = [];
  const controller = new AbortController();

  assert.deepEqual(
    await searchBranchwater(
      SEARCH_URL,
      PAYLOAD,
      options(controller, { onStatus: (state) => states.push(state) })
    ),
    ROWS
  );
  assert.deepEqual(
    calls.map(({ method, url }) => [method, url]),
    [
      ['post', SEARCH_URL],
      ['get', STATUS_URL],
      ['get', STATUS_URL],
      ['get', STATUS_URL],
      ['get', publishedResultsUrl],
    ]
  );
  assert.ok(states.includes('queued'));
  assert.ok(states.includes('running'));
  assert.ok(states.indexOf('queued') < states.indexOf('running'));
  assert.ok(states.every((state) => ['queued', 'running'].includes(state)));
  assert.ok(calls.every((call) => call.signal === controller.signal));
});

test('fetches the empty array for a completed NO_RESULTS job', async (t) => {
  const calls = mockRequests(t, [
    { status: 202, data: submission() },
    { data: status('NO_RESULTS') },
    { data: [] },
  ]);

  assert.deepEqual(
    await searchBranchwater(
      `${SEARCH_URL}mags?accession=MGYG123`,
      undefined,
      options()
    ),
    []
  );
  assert.deepEqual(
    calls.map((call) => call.method),
    ['post', 'get', 'get']
  );
  assert.equal(calls[2].url, RESULTS_URL);
});

test('reports a failed job reason without fetching unavailable results', async (t) => {
  const reason =
    'Branchwater metadata database is unavailable. Please try later.';
  const calls = mockRequests(t, [
    { status: 202, data: submission() },
    { data: status('FAILED', { reason }) },
  ]);

  await assert.rejects(
    searchBranchwater(SEARCH_URL, PAYLOAD, options()),
    (error) => error.message.includes(reason)
  );
  assert.equal(calls.length, 2);
});

for (const stage of ['submission', 'status', 'results']) {
  test(`rejects HTTP failures during ${stage} without resubmitting`, async (t) => {
    const replies = [];
    if (stage !== 'submission')
      replies.push({ status: 202, data: submission() });
    if (stage === 'results') replies.push({ data: status('SUCCESS') });
    replies.push({ status: 503, data: { detail: 'Temporarily unavailable.' } });
    const expectedCalls = replies.length;
    const calls = mockRequests(t, replies);

    await assert.rejects(searchBranchwater(SEARCH_URL, PAYLOAD, options()));
    assert.equal(calls.length, expectedCalls);
    assert.equal(calls.filter((call) => call.method === 'post').length, 1);
  });
}

for (const [description, replies] of [
  ['legacy response is not an array', [{ data: { results: ROWS } }]],
  ['legacy array contains non-results', [{ data: [null] }]],
  [
    'submission has no status URL',
    [{ status: 202, data: submission({ status_url: null }) }],
  ],
  [
    'submission has no results URL',
    [{ status: 202, data: submission({ results_url: '' }) }],
  ],
  [
    'submission has no job ID',
    [{ status: 202, data: submission({ job_id: '' }) }],
  ],
  ['submission has no job envelope', [{ status: 202, data: null }]],
  [
    'status has no job envelope',
    [{ status: 202, data: submission() }, { data: {} }],
  ],
  [
    'status is unknown',
    [{ status: 202, data: submission() }, { data: status('MYSTERY') }],
  ],
  [
    'status belongs to a different job',
    [
      { status: 202, data: submission() },
      { data: status('SUCCESS', { job_id: 'another-job' }) },
    ],
  ],
  [
    'completed results are not an array',
    [
      { status: 202, data: submission() },
      { data: status('SUCCESS') },
      { data: { data: ROWS } },
    ],
  ],
]) {
  test(`rejects malformed responses when ${description}`, async (t) => {
    const expectedCalls = replies.length;
    const calls = mockRequests(t, [...replies]);

    await assert.rejects(searchBranchwater(SEARCH_URL, PAYLOAD, options()));
    assert.equal(calls.length, expectedCalls);
    assert.equal(calls.filter((call) => call.method === 'post').length, 1);
  });
}

test('bounds polling without submitting a second job', async (t) => {
  const calls = mockRequests(t, [
    { status: 202, data: submission() },
    { data: status('QUEUED') },
    { data: status('RUNNING') },
  ]);

  await assert.rejects(
    searchBranchwater(SEARCH_URL, PAYLOAD, options(undefined, { maxPolls: 2 }))
  );
  assert.deepEqual(
    calls.map((call) => call.method),
    ['post', 'get', 'get']
  );
});

test('an already aborted search makes no requests', async (t) => {
  const calls = mockRequests(t, []);
  const controller = new AbortController();
  controller.abort();

  await assert.rejects(
    searchBranchwater(SEARCH_URL, PAYLOAD, options(controller)),
    isCancellation
  );
  assert.equal(calls.length, 0);
});

test(
  'aborting between polls clears the timer and stops requests',
  { timeout: 1000 },
  async (t) => {
    const calls = mockRequests(t, [
      { status: 202, data: submission() },
      { data: status('QUEUED') },
    ]);
    const controller = new AbortController();
    const timerScheduled = deferred();
    const timers = new Set();
    const originalSetTimeout = global.setTimeout;
    const originalClearTimeout = global.clearTimeout;
    global.setTimeout = (callback, delay, ...args) => {
      const handle = originalSetTimeout(() => {
        timers.delete(handle);
        callback(...args);
      }, delay);
      timers.add(handle);
      timerScheduled.resolve();
      return handle;
    };
    global.clearTimeout = (handle) => {
      timers.delete(handle);
      return originalClearTimeout(handle);
    };
    t.after(() => {
      controller.abort();
      for (const timer of timers) originalClearTimeout(timer);
      global.setTimeout = originalSetTimeout;
      global.clearTimeout = originalClearTimeout;
    });

    const pending = searchBranchwater(
      SEARCH_URL,
      PAYLOAD,
      options(controller, { pollIntervalMs: 60_000 })
    );
    const rejected = assert.rejects(pending, isCancellation);
    await timerScheduled.promise;
    const requestCount = calls.length;
    assert.equal(
      requestCount,
      2,
      'The first status request should not wait for a timer'
    );
    assert.equal(calls[1].url, STATUS_URL);
    controller.abort();
    await rejected;
    assert.equal(timers.size, 0);
    assert.equal(calls.length, requestCount);
  }
);

for (const stage of ['submission', 'status', 'results']) {
  test(`ignores an in-flight ${stage} response after cancellation`, async (t) => {
    const controller = new AbortController();
    const requestStarted = deferred();
    const response = deferred();
    const replies = [];
    if (stage !== 'submission')
      replies.push({ status: 202, data: submission() });
    if (stage === 'results') replies.push({ data: status('SUCCESS') });
    replies.push((config) => {
      assert.equal(config.signal, controller.signal);
      requestStarted.resolve();
      return response.promise;
    });
    const expectedCalls = replies.length;
    const calls = mockRequests(t, replies);
    const states = [];
    const pending = searchBranchwater(
      SEARCH_URL,
      PAYLOAD,
      options(controller, { onStatus: (state) => states.push(state) })
    );
    const rejected = assert.rejects(pending, isCancellation);

    await requestStarted.promise;
    const previousStates = [...states];
    controller.abort();
    response.resolve({ data: stage === 'status' ? status('SUCCESS') : ROWS });
    await rejected;
    assert.equal(calls.length, expectedCalls);
    assert.deepEqual(states, previousStates);
  });
}
