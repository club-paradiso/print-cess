export type SelectedFileReadOptions = {
  /** Allows short, deterministic timeout tests without waiting for a cloud provider. */
  retryDelaysMs?: readonly number[];
  perReadTimeoutMs?: number;
  totalTimeoutMs?: number;
  signal?: AbortSignal | undefined;
};

const FILE_READ_RETRY_DELAYS_MS = [0, 250, 750, 1500, 3000] as const;
const FILE_READ_TOTAL_TIMEOUT_MS = 30_000;
const FILE_READ_ATTEMPT_TIMEOUT_MS = 6_000;

/**
 * The Files picker may return an iCloud-backed File before its provider has
 * downloaded the bytes. Prefer arrayBuffer; fall back to FileReader for older
 * WebKit, and retry partial/empty reads without transmitting anything. Each
 * read and the entire operation have deadlines so a stalled provider never
 * leaves the print UI spinning indefinitely.
 */
export async function readProviderBytes(
  open: () => Blob,
  complete: (bytes: Uint8Array) => boolean,
  options: SelectedFileReadOptions = {},
): Promise<Uint8Array | undefined> {
  const delays = options.retryDelaysMs ?? FILE_READ_RETRY_DELAYS_MS;
  const deadline = Date.now() + (options.totalTimeoutMs ?? FILE_READ_TOTAL_TIMEOUT_MS);
  const perReadTimeoutMs = options.perReadTimeoutMs ?? FILE_READ_ATTEMPT_TIMEOUT_MS;

  for (const delayMs of delays) {
    if (options.signal?.aborted || Date.now() >= deadline) break;
    if (delayMs > 0) await waitForFileProvider(Math.min(delayMs, deadline - Date.now()));

    const arrayTimeout = Math.min(perReadTimeoutMs, deadline - Date.now());
    if (options.signal?.aborted || arrayTimeout <= 0) break;
    try {
      const bytes = new Uint8Array(await readArrayBufferWithTimeout(open(), arrayTimeout));
      if (!options.signal?.aborted && complete(bytes)) return bytes;
      bytes.fill(0);
    } catch {
      // WebKit may time out or report NotReadableError while iCloud downloads.
    }

    if (typeof FileReader !== "undefined") {
      const readerTimeout = Math.min(perReadTimeoutMs, deadline - Date.now());
      if (options.signal?.aborted || readerTimeout <= 0) break;
      try {
        const bytes = new Uint8Array(await readWithFileReader(open(), readerTimeout));
        if (!options.signal?.aborted && complete(bytes)) return bytes;
        bytes.fill(0);
      } catch {
        // Try again only while the deadline permits.
      }
    }
  }

  return undefined;
}

function readArrayBufferWithTimeout(file: Blob, timeoutMs: number): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      reject(new Error("File provider read timed out"));
    }, timeoutMs);
    void Promise.resolve()
      .then(() => file.arrayBuffer())
      .then(
        (bytes) => {
          if (settled) {
            // A late cloud-provider reply must not remain in memory after retry.
            new Uint8Array(bytes).fill(0);
            return;
          }
          settled = true;
          clearTimeout(timer);
          resolve(bytes);
        },
        (error: unknown) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(error);
        },
      );
  });
}

function readWithFileReader(file: Blob, timeoutMs: number): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    let settled = false;
    const finish = (result: ArrayBuffer | Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (result instanceof ArrayBuffer) resolve(result);
      else reject(result);
    };
    const timer = setTimeout(() => {
      finish(new Error("FileReader timed out"));
      try {
        reader.abort();
      } catch {
        // A completed or closed reader needs no cancellation.
      }
    }, timeoutMs);
    reader.addEventListener(
      "load",
      () =>
        finish(
          reader.result instanceof ArrayBuffer
            ? reader.result
            : new Error("FileReader returned a non-binary result"),
        ),
      { once: true },
    );
    reader.addEventListener("error", () => finish(reader.error ?? new Error("FileReader failed")), {
      once: true,
    });
    reader.addEventListener("abort", () => finish(new Error("FileReader aborted")), { once: true });
    try {
      reader.readAsArrayBuffer(file);
    } catch (error) {
      finish(error instanceof Error ? error : new Error("FileReader failed"));
    }
  });
}

function waitForFileProvider(delayMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}
