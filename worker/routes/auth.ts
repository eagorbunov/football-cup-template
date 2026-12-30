import { Hono } from 'hono';
import { z } from 'zod';
import {
  checkRateLimit,
  clearFailedLogins,
  createCoachSession,
  destroyCoachSession,
  isAuthenticatedCoach,
  recordFailedLogin,
  requireCsrfHeader,
  verifyCoachPassword,
} from '../auth';
import type { Env } from '../env';

export const authRoutes = new Hono<{ Bindings: Env }>();

const loginSchema = z.object({
  password: z.string().min(1).max(200),
});

authRoutes.get('/session', async (c) => {
  const authenticated = await isAuthenticatedCoach(c);
  return c.json(
    {
      authenticated,
      isDevEnvironment: c.env.ENVIRONMENT !== 'production',
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
});

authRoutes.post('/login', requireCsrfHeader, async (c) => {
  if (!c.env.COACH_PASSWORD_HASH || !c.env.SESSION_SECRET) {
    return c.json(
      { error: 'Coach password secret is not configured on the server yet.' },
      503
    );
  }

  const rl = await checkRateLimit(c);
  if (!rl.allowed) {
    c.header('Retry-After', String(rl.retryAfterSeconds));
    return c.json(
      {
        error: `Too many failed attempts. Please try again in ${Math.ceil(rl.retryAfterSeconds / 60)} minute(s).`,
      },
      429
    );
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid request payload.' }, 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Please enter the coach password.' }, 400);
  }

  const valid = await verifyCoachPassword(parsed.data.password, c.env.COACH_PASSWORD_HASH);
  if (!valid) {
    await recordFailedLogin(c.env.DB, rl.ipHash);
    return c.json({ error: 'Incorrect password. Please try again.' }, 401);
  }

  await clearFailedLogins(c.env.DB, rl.ipHash);
  await createCoachSession(c);

  return c.json({ authenticated: true }, 200, { 'Cache-Control': 'no-store' });
});

authRoutes.post('/logout', requireCsrfHeader, async (c) => {
  await destroyCoachSession(c);
  return c.json({ authenticated: false }, 200, { 'Cache-Control': 'no-store' });
});
