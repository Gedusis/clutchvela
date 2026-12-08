/** Bound actual bytes, including streamed bodies without Content-Length. */
export class RequestBodyError extends Error {
  constructor(public status: 400 | 408 | 413) { super(status === 413 ? "Request too large" : status === 408 ? "Request timed out" : "Invalid JSON body"); }
}
export async function readJsonBody(req: Request, maxBytes: number, timeoutMs = 10000): Promise<Record<string, unknown>> {
  const length = req.headers.get("content-length");
  if (length && /^\d+$/.test(length) && Number(length) > maxBytes) throw new RequestBodyError(413);
  if (!req.body) throw new RequestBodyError(400);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new RequestBodyError(408)), timeoutMs); });
  try {
    while (true) {
      const {done, value} = await Promise.race([reader.read(), deadline]);
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new RequestBodyError(413);
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const value = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(bytes));
    if (!value || Array.isArray(value) || typeof value !== "object") throw new RequestBodyError(400);
    return value;
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    if (error instanceof RequestBodyError) throw error;
    throw new RequestBodyError(400);
  } finally { clearTimeout(timer); reader.releaseLock(); }
}
