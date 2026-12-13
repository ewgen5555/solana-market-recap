export const UPSTREAM_TIMEOUT_MS = 12_000;

export class UpstreamTimeoutError extends Error {
  constructor() {
    super(`Upstream request timed out after ${UPSTREAM_TIMEOUT_MS / 1_000} seconds.`);
    this.name = "UpstreamTimeoutError";
  }
}

export async function withUpstreamTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    return await operation(controller.signal);
  } catch (error) {
    if (controller.signal.aborted) throw new UpstreamTimeoutError();
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
