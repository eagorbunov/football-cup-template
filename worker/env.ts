export interface Env {
  DB: D1Database;
  ENVIRONMENT: string;
  COACH_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
}
