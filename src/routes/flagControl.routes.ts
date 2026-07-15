// src/routes/flagControl.routes.ts

/**
 * FLAG CONTROL
 *
 * A tiny JSON store so researchers can change which prototype variant the RN app
 * shows, from outside the corporate network. One blob per string key:
 *
 *   { defaultVariant: string, autoLoop: boolean, showStopwatch: boolean, updatedAt: number }
 *
 * The store is in-memory on purpose. Cloud Run has no persistent local disk, so a
 * file-backed store would be lost on restart anyway and would diverge across
 * instances. Deploy with --max-instances=1 so every reader sees the same blob.
 * A restart drops the record; the app re-seeds its key on next launch.
 */

import { Router, Request, Response } from 'express';

const router = Router();

const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/;

interface FlagBlob {
  updatedAt: number;
  [field: string]: unknown;
}

const store = new Map<string, FlagBlob>();

// GET a key's blob. An unseeded key returns updatedAt: 0, which the control page
// reads as "no record yet" and the app reads as "seed me".
router.get('/flag-control/:key', (req: Request, res: Response) => {
  const { key } = req.params;

  if (!KEY_RE.test(key)) {
    res.status(400).json({ error: 'invalid key' });
    return;
  }

  const stored = store.get(key) ?? { updatedAt: 0 };
  console.log(`🚩 GET flag-control/${key} →`, JSON.stringify(stored));

  res.json(stored);
});

// POST a partial blob. Merges over whatever is stored, last write wins.
router.post('/flag-control/:key', (req: Request, res: Response) => {
  const { key } = req.params;

  if (!KEY_RE.test(key)) {
    res.status(400).json({ error: 'invalid key' });
    return;
  }

  const body = req.body;
  const incoming: Record<string, unknown> =
    body && typeof body === 'object' && !Array.isArray(body) ? { ...body } : {};

  // The server owns the clock — a client must never set updatedAt.
  delete incoming.updatedAt;

  const existing = store.get(key) ?? {};
  const merged: FlagBlob = { ...existing, ...incoming, updatedAt: Date.now() };
  store.set(key, merged);

  console.log(`🚩 POST flag-control/${key} →`, JSON.stringify(merged));

  res.json(merged);
});

router.all('/flag-control/:key', (req: Request, res: Response) => {
  res.status(405).json({ error: 'method not allowed' });
});

export default router;
