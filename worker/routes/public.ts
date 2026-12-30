import { Hono } from 'hono';
import { buildTournamentSnapshot } from '../../shared/tournament-engine';
import { getActiveTournamentMeta, loadRawTournamentData } from '../db';
import type { Env } from '../env';

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get('/tournament', async (c) => {
  const meta = await getActiveTournamentMeta(c.env.DB);
  if (!meta) {
    return c.json({ error: 'Tournament database is not initialized yet.' }, 503);
  }

  const etag = `"${meta.id}-v${meta.state_version}-${meta.updated_at}"`;
  if (c.req.header('If-None-Match') === etag) {
    return new Response(null, {
      status: 304,
      headers: { ETag: etag, 'Cache-Control': 'no-cache' },
    });
  }

  const raw = await loadRawTournamentData(c.env.DB);
  const { snapshot } = buildTournamentSnapshot(raw);

  return c.json(snapshot, 200, { ETag: etag, 'Cache-Control': 'no-cache' });
});

publicRoutes.get('/health', async (c) => {
  const meta = await getActiveTournamentMeta(c.env.DB);
  return c.json({
    ok: meta !== null,
    environment: c.env.ENVIRONMENT ?? 'unknown',
    tournamentId: meta?.id ?? null,
    stateVersion: meta?.state_version ?? null,
  });
});
