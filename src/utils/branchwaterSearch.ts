import axios, { type AxiosResponse } from 'axios';

import type { BranchwaterResult } from './branchwater';

export interface BranchwaterSearchOptions {
  signal: AbortSignal;
  onStatus?: (status: 'queued' | 'running') => void;
  pollIntervalMs?: number;
  maxPolls?: number;
}

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Branchwater search cancelled.', 'AbortError');
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonemptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function readResults(value: unknown): BranchwaterResult[] {
  if (!Array.isArray(value) || !value.every(isObject)) {
    throw new Error('Branchwater returned an invalid results response.');
  }
  return value;
}

function readJob(value: unknown): Record<string, unknown> {
  if (!isObject(value) || !isObject(value.data)) {
    throw new Error('Branchwater returned an invalid job response.');
  }
  return value.data;
}

async function request(
  send: () => Promise<AxiosResponse<unknown>>,
  signal: AbortSignal,
  action: string
): Promise<AxiosResponse<unknown>> {
  checkAborted(signal);
  try {
    const response = await send();
    checkAborted(signal);
    return response;
  } catch (error) {
    checkAborted(signal);
    if (axios.isAxiosError(error)) {
      const detail = error.response
        ? `HTTP ${error.response.status}`
        : error.message;
      throw new Error(`Unable to ${action} (${detail}).`);
    }
    throw error;
  }
}

function waitForPoll(delay: number, signal: AbortSignal): Promise<void> {
  checkAborted(signal);
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new DOMException('Branchwater search cancelled.', 'AbortError'));
    };
    timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delay);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function searchBranchwater(
  url: string,
  payload: unknown,
  {
    signal,
    onStatus,
    pollIntervalMs = 5000,
    maxPolls = 180,
  }: BranchwaterSearchOptions
): Promise<BranchwaterResult[]> {
  checkAborted(signal);
  if (
    !Number.isFinite(pollIntervalMs) ||
    pollIntervalMs < 0 ||
    !Number.isInteger(maxPolls) ||
    maxPolls < 1
  ) {
    throw new Error('Invalid Branchwater polling settings.');
  }

  const config = { signal, timeout: 30000 };
  const submission = await request(
    () =>
      axios.post<unknown>(url, payload, {
        ...config,
        timeout: 360000,
        headers: { 'Content-Type': 'application/json', Accept: '*/*' },
      }),
    signal,
    'submit the Branchwater search'
  );
  checkAborted(signal);
  if (submission.status === 200) return readResults(submission.data);
  if (submission.status !== 202) {
    throw new Error(`Unexpected Branchwater HTTP status ${submission.status}.`);
  }

  const job = readJob(submission.data);
  if (
    !isNonemptyString(job.job_id) ||
    job.status !== 'QUEUED' ||
    !isNonemptyString(job.status_url) ||
    !isNonemptyString(job.results_url)
  ) {
    throw new Error('Branchwater returned an invalid job submission response.');
  }
  const statusUrl = job.status_url;
  const resultsUrl = job.results_url;
  onStatus?.('queued');

  for (let poll = 0; poll < maxPolls; poll++) {
    if (poll > 0) await waitForPoll(pollIntervalMs, signal);
    const response = await request(
      () => axios.get<unknown>(statusUrl, config),
      signal,
      'check the Branchwater search status'
    );
    checkAborted(signal);
    if (response.status !== 200) {
      throw new Error(`Unexpected Branchwater HTTP status ${response.status}.`);
    }
    const current = readJob(response.data);
    if (current.job_id !== undefined && current.job_id !== job.job_id) {
      throw new Error('Branchwater returned a status for a different job.');
    }

    switch (current.status) {
      case 'QUEUED':
      case 'RUNNING':
        onStatus?.(current.status === 'QUEUED' ? 'queued' : 'running');
        break;
      case 'SUCCESS':
      case 'NO_RESULTS': {
        if (
          current.results_url !== undefined &&
          !isNonemptyString(current.results_url)
        ) {
          throw new Error('Branchwater returned an invalid results URL.');
        }
        const currentResultsUrl = isNonemptyString(current.results_url)
          ? current.results_url
          : resultsUrl;
        const results = await request(
          () => axios.get<unknown>(currentResultsUrl, config),
          signal,
          'retrieve the Branchwater search results'
        );
        checkAborted(signal);
        if (results.status !== 200) {
          throw new Error(
            `Unexpected Branchwater HTTP status ${results.status}.`
          );
        }
        return readResults(results.data);
      }
      case 'FAILED':
        throw new Error(
          isNonemptyString(current.reason)
            ? current.reason
            : 'The Branchwater search failed.'
        );
      default:
        throw new Error('Branchwater returned an invalid job status.');
    }
  }

  checkAborted(signal);
  throw new Error(
    'Stopped waiting for results because the search is taking longer than expected. The search may still be running.'
  );
}
