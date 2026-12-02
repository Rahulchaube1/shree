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
