#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  generateTournamentFromConfig,
  renderSeedSql,
  type TournamentInputConfig,
} from '../shared/tournament-engine';

const rootDir = resolve(import.meta.dirname, '..');
const configArg = process.argv[2] ?? 'tournament.config.json';
const configPath = resolve(rootDir, configArg);
const outPath = resolve(rootDir, 'migrations', '0002_seed_tournament.sql');

const rawJson = JSON.parse(readFileSync(configPath, 'utf8')) as TournamentInputConfig;
const seed = generateTournamentFromConfig(rawJson);
const sql = renderSeedSql(seed);

writeFileSync(outPath, sql, 'utf8');

const runtimeCfg = JSON.parse(seed.tournament.config_json) as { expectedEnd: string; firstKickOff: string };
console.log(`\nGenerated migrations/0002_seed_tournament.sql from ${configArg}`);
console.log(`  Tournament : ${seed.tournament.name} (${seed.tournament.event_date})`);
console.log(`  Format     : ${rawJson.knockoutFormat}`);
console.log(`  Groups     : ${seed.groups.length} (${seed.teams.length} teams)`);
console.log(`  Matches    : ${seed.matches.length} (${seed.dependencies.length} knockout dependency slots)`);
console.log(`  Schedule   : ${runtimeCfg.firstKickOff} – ${runtimeCfg.expectedEnd}\n`);
