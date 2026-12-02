// Keep the last, possibly incomplete line across network chunks.
export async function* readLines(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader(),
    decoder = new TextDecoder();
  let pending = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += done
        ? decoder.decode()
        : decoder.decode(value, { stream: true });
      const lines = pending.split('\n');
      pending = lines.pop() || '';
      for (const line of lines) if (line.trim()) yield line.trim();
      if (done) break;
    }
    if (pending.trim()) yield pending.trim();
  } finally {
    reader.releaseLock();
  }
}

export async function consumeAnswer(
  response: Response,
  handle: (event: any) => Promise<void>,
) {
  if (!response.ok) {
    const reason = await response.json().catch(() => ({}));
    throw new Error(
      reason.message ||
        (
          {
            401: 'Your session expired. Sign in again to continue.',
            403: 'This request was declined. Refresh Qknow and try again.',
            429: 'Too many requests. Wait a moment and retry.',
            504: 'This answer timed out. Retry or choose another model.',
          } as Record<number, string>
        )[response.status] ||
        'The chat service is temporarily unavailable. Please retry.',
    );
  }
  if (!response.body)
    throw new Error('The connection closed before Qknow answered.');
  for await (const line of readLines(response.body)) {
    const event = JSON.parse(line);
    await handle(event);
    if (event.type === 'messageEnd' || event.type === 'error') return;
  }
  throw new Error('The answer was interrupted. Please retry.');
}
