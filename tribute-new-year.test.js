import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewYearForwarder } from './tribute-new-year.js';

test('forwards only the matching product with original signed bytes', async () => {
  const calls = [];
  const handler = createNewYearForwarder({ apiKey: 'test', fetchImpl: async (url, options) => {
    calls.push([url, options]);
    return url.includes('/products?') ? { ok: true, json: async () => ({ rows: [{ id: 42, webLink: 'https://web.tribute.tg/p/Qan' }] }) } : { ok: true };
  }});
  const raw = Buffer.from('original');
  let next = 0;
  let status; const response = { sendStatus: n => { status = n; } };
  const request = id => ({ body: { name: 'new_digital_product', payload: { product_id: id } }, rawBody: raw, get: () => 'signature' });
  await handler(request(7), response, () => next++);
  assert.equal(calls.length, 1);
  await handler(request(42), response, () => next++);
  assert.equal(calls.length, 2);
  assert.equal(calls[1][1].body, raw);
  assert.equal(calls[1][1].headers['trbt-signature'], 'signature');
  assert.equal(next, 1);
  assert.equal(status, 200);
});
test('returns retryable status when forwarding fails', async () => {
  const handler = createNewYearForwarder({ apiKey: 'test', fetchImpl: async url =>
    url.includes('/products?') ? { ok: true, json: async () => ({ rows: [{ id: 42, webLink: 'https://web.tribute.tg/p/Qan' }] }) } : { ok: false }
  });
  let status;
  await handler({ body: { name: 'digital_product_refunded', payload: { product_id: 42 } }, rawBody: Buffer.from('{}'), get: () => 'sig' },
    { sendStatus: n => { status = n; } }, () => assert.fail('should retry'));
  assert.equal(status, 503);
});
