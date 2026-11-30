import test from 'node:test';
import assert from 'node:assert/strict';
import { HttpError, readRequestText } from '../server/asaas-billing.js';

function streamedRequest(chunks, headers = {}) {
  let index = 0;
  let canceled = false;
  const stream = new ReadableStream({
    pull(controller) {
      if (index >= chunks.length) controller.close();
      else controller.enqueue(chunks[index++]);
    },
    cancel() { canceled = true; },
  });
  const request = new Request('https://metriflux.test/api', {
    method: 'POST',
    headers,
    body: stream,
    duplex: 'half',
  });
  return { request, wasCanceled: () => canceled };
}

test('reads a request within the byte limit even without Content-Length', async () => {
  const { request } = streamedRequest([new TextEncoder().encode('{"name":"Metriflux"}')]);
  assert.equal(await readRequestText(request, 64), '{"name":"Metriflux"}');
});

test('rejects an oversized streamed body when Content-Length is absent', async () => {
  const { request, wasCanceled } = streamedRequest([new Uint8Array(6), new Uint8Array(6)]);
  await assert.rejects(readRequestText(request, 10), (error) => error instanceof HttpError && error.status === 413);
  assert.equal(wasCanceled(), true);
});

test('rejects an oversized declared body before reading it', async () => {
  let pulled = false;
  const request = new Request('https://metriflux.test/api', {
    method: 'POST',
    headers: { 'content-length': '11' },
    body: new ReadableStream({ pull() { pulled = true; } }, { highWaterMark: 0 }),
    duplex: 'half',
  });
  await assert.rejects(readRequestText(request, 10), (error) => error instanceof HttpError && error.status === 413);
  assert.equal(pulled, false);
});

test('rejects malformed lengths and invalid UTF-8', async () => {
  const malformedLength = streamedRequest([new Uint8Array([123])], { 'content-length': '1.5' }).request;
  await assert.rejects(readRequestText(malformedLength, 10), (error) => error instanceof HttpError && error.status === 400);

  const invalidUtf8 = streamedRequest([new Uint8Array([0xff])]).request;
  await assert.rejects(readRequestText(invalidUtf8, 10), (error) => error instanceof HttpError && error.status === 400);
});
