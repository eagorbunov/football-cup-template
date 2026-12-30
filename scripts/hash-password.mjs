#!/usr/bin/env node
import { pbkdf2Sync, randomBytes } from 'node:crypto';

const password = process.argv[2];

if (!password || password.length < 6) {
  console.error('Usage: npm run hash-password -- "<your-coach-password>"');
  console.error('Password must be at least 6 characters long.');
  process.exit(1);
}

const iterations = 100_000;
const salt = randomBytes(16);
const derived = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
const formatted = `pbkdf2_sha256$${iterations}$${salt.toString('base64')}$${derived.toString('base64')}`;

console.log('\nGenerated COACH_PASSWORD_HASH:\n');
console.log(formatted);
console.log('\nUpload it to Cloudflare Pages:');
console.log('  npx wrangler pages secret put COACH_PASSWORD_HASH --project-name=<your-project>');
console.log('Or add it to .dev.vars for local development.\n');
