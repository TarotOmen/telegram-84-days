const PRODUCT_URL = 'https://web.tribute.tg/p/Qan';
const DESTINATION = 'https://happy-new-year-bot.onrender.com/webhook/tribute';

export function createNewYearForwarder({ apiKey, fetchImpl = fetch }) {
  let productId;
  let lookup;
  async function resolve() {
    if (productId) return productId;
    if (!lookup) {
      lookup = (async () => {
        if (!apiKey) throw new Error('Tribute key unavailable');
        const signal = AbortSignal.timeout(4000);
        for (let page = 1; page <= 100; page++) {
          const response = await fetchImpl('https://tribute.tg/api/v1/products?type=digital&size=100&page=' + page, {
            headers: { 'Api-Key': apiKey }, signal
          });
          if (!response.ok) throw new Error('Tribute lookup failed');
          const data = await response.json();
          const rows = Array.isArray(data.rows) ? data.rows : [];
          const match = rows.find(p => [p.webLink, p.link].some(link => link?.replace(/\/$/, '') === PRODUCT_URL));
          if (match?.id) return productId = String(match.id);
          if (rows.length < 100) break;
        }
        throw new Error('New Year product not found');
      })().finally(() => { lookup = undefined; });
    }
    return lookup;
  }
  return async (req, res, next) => {
    if (!['new_digital_product', 'digital_product_refunded'].includes(req.body?.name) ||
        req.body?.payload?.product_id == null) return next();
    try {
      if (String(req.body.payload.product_id) !== await resolve()) return next();
      if (!Buffer.isBuffer(req.rawBody)) return res.sendStatus(400);
      const response = await fetchImpl(DESTINATION, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'trbt-signature': req.get('trbt-signature') },
        body: req.rawBody, signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) throw new Error('New Year delivery endpoint unavailable');
      return res.sendStatus(200);
    } catch {
      console.error('New Year Tribute forwarding failed');
      return res.sendStatus(503);
    }
  };
}
