export class ApiRequestError extends Error {
  public readonly status: number | null;
  public readonly retryable: boolean;

  constructor(message: string, status: number | null, retryable: boolean) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.retryable = retryable;
  }
}

export interface RetryOptions {
  readonly maxRetries: number;
  readonly baseDelayMs?: number;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

function combineAbortSignals(
  externalSignal: AbortSignal | undefined,
  timeoutSignal: AbortSignal
): AbortSignal {
  if (!externalSignal) return timeoutSignal;
  const controller = new AbortController();
  const onAbort = (): void => controller.abort();
  if (externalSignal.aborted || timeoutSignal.aborted) {
    controller.abort();
    return controller.signal;
  }
  externalSignal.addEventListener('abort', onAbort, { once: true });
  timeoutSignal.addEventListener('abort', onAbort, { once: true });
  return controller.signal;
}

/**
 * Fetches JSON with per-attempt timeout and exponential backoff + jitter.
 * Retries transient network errors, 408, 429, and 5xx responses; fails fast on 4xx.
 */
export async function fetchJsonWithRetry(
  url: string,
  options: RetryOptions
): Promise<unknown> {
  const {
    maxRetries,
    baseDelayMs = 450,
    timeoutMs = 12_000,
    signal,
    sleep = defaultSleep,
  } = options;

  let lastError: Error = new ApiRequestError(`Request failed: ${url}`, null, true);

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (signal?.aborted) {
      throw new ApiRequestError('Request aborted by caller', null, false);
    }

    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);
    const mergedSignal = combineAbortSignals(signal, timeoutController.signal);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.api+json, application/json',
        },
        signal: mergedSignal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const retryable = isRetryableStatus(response.status);
        const error = new ApiRequestError(
          `HTTP ${response.status} while fetching ${url}`,
          response.status,
          retryable
        );
        if (!retryable || attempt === maxRetries) {
          throw error;
        }
        lastError = error;
      } else {
        const payload: unknown = await response.json();
        return payload;
      }
    } catch (err: unknown) {
      clearTimeout(timeoutId);

      if (err instanceof ApiRequestError && !err.retryable) {
        throw err;
      }

      if (signal?.aborted) {
        throw new ApiRequestError('Request aborted by caller', null, false);
      }

      const message =
        err instanceof Error ? err.message : 'Unknown network failure';
      lastError =
        err instanceof ApiRequestError
          ? err
          : new ApiRequestError(message, null, true);

      if (attempt === maxRetries) {
        throw lastError;
      }
    }

    // Exponential backoff with +/- 20% jitter
    const exponential = baseDelayMs * Math.pow(2, attempt);
    const jitter = exponential * (0.8 + Math.random() * 0.4);
    await sleep(Math.round(jitter));
  }

  throw lastError;
}
