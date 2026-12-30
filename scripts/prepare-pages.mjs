#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');
const distDir = join(rootDir, 'dist');
const clientDist = join(distDir, 'client');
const pagesDeployDir = join(distDir, 'pages-deploy');
const pagesPublicDir = join(pagesDeployDir, 'public');

// Locate compiled worker entry produced by @cloudflare/vite-plugin inside dist/<worker_name>/index.js
let workerBundle = null;
if (existsSync(distDir)) {
  for (const entry of readdirSync(distDir)) {
    if (entry === 'client' || entry === 'pages-deploy') continue;
    const candidate = join(distDir, entry, 'index.js');
    if (existsSync(candidate)) {
      workerBundle = candidate;
      break;
    }
  }
}

if (!existsSync(clientDist) || !workerBundle) {
  console.error('Missing build output. Run "npm run build" first.');
  process.exit(1);
}

const rawConfig = readFileSync(join(rootDir, 'wrangler.jsonc'), 'utf8');
const stripped = rawConfig.replace(/^\s*\/\/.*$/gm, '');
const wranglerCfg = JSON.parse(stripped);
const dbEntry = (wranglerCfg.d1_databases || []).find((d) => d.binding === 'DB');

if (!dbEntry || !dbEntry.database_id) {
  console.error('Could not find D1 binding "DB" in wrangler.jsonc.');
  process.exit(1);
}

const projectName = process.argv[2] || process.env.PAGES_PROJECT_NAME || wranglerCfg.name || 'football-cup-live';

rmSync(pagesDeployDir, { recursive: true, force: true });
mkdirSync(pagesPublicDir, { recursive: true });

cpSync(clientDist, pagesPublicDir, {
  recursive: true,
  filter: (src) => !src.endsWith('.assetsignore'),
});

cpSync(workerBundle, join(pagesPublicDir, '_worker.js'));

writeFileSync(
  join(pagesPublicDir, '_routes.json'),
  JSON.stringify(
    {
      version: 1,
      include: ['/api/*'],
      exclude: [],
    },
    null,
    2
  )
);

writeFileSync(
  join(pagesDeployDir, 'wrangler.json'),
  JSON.stringify(
    {
      name: projectName,
      pages_build_output_dir: './public',
      compatibility_date: wranglerCfg.compatibility_date || '2025-05-01',
      compatibility_flags: wranglerCfg.compatibility_flags || ['nodejs_compat'],
      vars: {
        ENVIRONMENT: 'production',
      },
      d1_databases: [
        {
          binding: 'DB',
          database_name: dbEntry.database_name,
          database_id: dbEntry.database_id,
        },
      ],
    },
    null,
    2
  )
);

rmSync(join(rootDir, '.wrangler', 'deploy', 'config.json'), { force: true });

console.log(`Prepared Cloudflare Pages bundle in dist/pages-deploy for project "${projectName}" (DB: ${dbEntry.database_name}).`);
