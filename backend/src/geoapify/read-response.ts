export async function readGeoapifyResponse(
  response: Response,
  maxBytes: number,
) {
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > maxBytes) {
    await response.body?.cancel();
    throw new Error('Ответ провайдера превышает допустимый размер');
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Провайдер вернул пустой ответ');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error('Ответ провайдера превышает допустимый размер');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}
