import { Router } from 'express';
import { getOrder } from './requests.js';
export function createSmmQualityRouter() {
const router = Router();
router.post('/order', async (req, res) => {
  const orderId = req.body?.orderId;
  if (typeof orderId !== 'string' || !orderId.trim() || orderId.trim().length > 100) return res.status(400).json({ success: false, error: 'Order ID is required.' });
  try { res.json({ success: true, order: await getOrder(orderId.trim()) }); }
  catch (error) { res.status(502).json({ success: false, error: error.message }); }
});
router.get('/services', async (_req, res) => {
  if (!process.env.SMMQUALITY_API_KEY) return res.status(503).json({ success: false, error: 'SMMQuality is not configured.' });
  try {
    const response = await fetch(process.env.SMMQUALITY_API_URL || 'https://www.smmquality.com/api/v2', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: process.env.SMMQUALITY_API_KEY, action: 'services' }), signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error();
    const services = await response.json();
    if (!Array.isArray(services)) throw new Error();
    res.json({ success: true, services });
  } catch { res.status(502).json({ success: false, error: 'Unable to fetch SMMQuality services.' }); }
});
return router;
}
