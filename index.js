const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3000;
const SIGNUM_URL = process.env.SIGNUM_URL; // Set in Replit secrets
const trendStore = {}; // in-memory store

app.post('/webhook', async (req, res) => {
  try {
    const payload = req.body || {};
    const symbol = payload.symbol || payload.ticker || 'BTCUSDT';
    const source = payload.source || '';
    const nowIso = payload.time || payload.timestamp || new Date().toISOString();

    if (source === 'S&O') {
      trendStore[symbol] = { state: payload.state, ts: nowIso };
      return res.json({ ok: true, stored: trendStore[symbol] });
    }

    if (source === 'PAC' && payload.event === 'Bullish Imbalance Mitigated') {
      const trend = trendStore[symbol];
      if (!trend || trend.state !== 'bullish') return res.json({ ok: false, reason: 'no bullish trend' });

      const diffMs = new Date(nowIso) - new Date(trend.ts);
      if (diffMs > 30 * 60 * 1000) return res.json({ ok: false, reason: 'trend too old', diffMinutes: diffMs / 60000 });

      const signumBody = {
        action: "buy",
        ticker: symbol,
        order_size: 1,
        position_size: 1,
        schema: "2",
        timestamp: new Date().toISOString(),
        bot_id: "kTNdQrM8"
      };

      if (!SIGNUM_URL) return res.status(500).json({ ok: false, reason: 'SIGNUM_URL not set on server' });

      const resp = await axios.post(SIGNUM_URL, signumBody, { headers: { "Content-Type": "application/json" } });
      return res.json({ ok: true, signumStatus: resp.status });
    }

    return res.json({ ok: false, reason: 'unhandled payload' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/', (req, res) => res.send('Middleware running'));
app.listen(PORT, () => console.log(`Listening on ${PORT}`));
