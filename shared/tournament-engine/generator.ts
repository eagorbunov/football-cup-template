import { tournamentInputConfigSchema } from './configSchema';
import type {
  GroupRecord,
  MatchDependencyRecord,
  MatchRecord,
  MatchStage,
  ScheduleBreak,
  TeamRecord,
  TournamentConfig,
  TournamentInputConfig,
  TournamentRecord,
} from './types';

export interface GeneratedTournamentSeed {
  tournament: TournamentRecord;
  groups: GroupRecord[];
  teams: TeamRecord[];
  matches: MatchRecord[];
  dependencies: MatchDependencyRecord[];
}

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatHHMM(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Generates balanced round-robin rounds using the circle (Berger) method.
 * Within each returned round, all pairings involve distinct teams (safe to schedule in parallel).
 */
function buildRoundRobinRounds(teamIds: string[]): Array<Array<[string, string]>> {
  const list: Array<string | null> = [...teamIds];
  if (list.length % 2 === 1) {
    list.push(null); // Bye
  }

  const n = list.length;
  const numRounds = n - 1;
  const half = n / 2;
  const rounds: Array<Array<[string, string]>> = [];

  for (let r = 0; r < numRounds; r++) {
    const pairings: Array<[string, string]> = [];
    for (let i = 0; i < half; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== null && b !== null) {
        pairings.push(r % 2 === 0 ? [a, b] : [b, a]);
      }
    }
    rounds.push(pairings);

    // Rotate everything except index 0
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  return rounds;
}

function escapeSql(value: string | null): string {
  if (value === null) return 'NULL';
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlNum(value: number | null): string {
  return value === null ? 'NULL' : String(value);
}

interface PendingMatch {
  code: string;
  stage: MatchStage;
  groupId: string | null;
  placementLabel: string | null;
  placementWinnerRank: number | null;
  placementLoserRank: number | null;
  teamAId: string | null;
  teamBId: string | null;
  preferredField?: number;
  deps?: Array<{
    slot: 'A' | 'B';
    sourceType: 'GROUP_RANK' | 'MATCH_WINNER' | 'MATCH_LOSER';
    sourceGroupId?: string;
    sourceRank?: number;
    sourceMatchCode?: string;
    placeholder: string;
  }>;
}

export function generateTournamentFromConfig(
  rawInput: TournamentInputConfig
): GeneratedTournamentSeed {
  const cfg = tournamentInputConfigSchema.parse(rawInput);
  const createdAt = new Date().toISOString();
  const isDe = cfg.language === 'de';

  const groups: GroupRecord[] = cfg.groups.map((g, idx) => ({
    id: `grp_${g.code.toLowerCase()}`,
    tournament_id: cfg.id,
    code: g.code,
    name: g.name,
    display_order: idx + 1,
  }));

  const teams: TeamRecord[] = [];
  let teamCounter = 1;
  for (let gi = 0; gi < cfg.groups.length; gi++) {
    const g = cfg.groups[gi];
    const groupId = groups[gi].id;
    for (let ti = 0; ti < g.teams.length; ti++) {
      const t = g.teams[ti];
      teams.push({
        id: `team_${String(teamCounter).padStart(2, '0')}`,
        tournament_id: cfg.id,
        group_id: groupId,
        name: t.name,
        short_name: t.shortName ?? t.name.slice(0, 14),
        seed_order: ti + 1,
      });
      teamCounter += 1;
    }
  }

  const fields = cfg.schedule.fields;
  const dur = cfg.schedule.matchDurationMinutes;
  const gap = cfg.schedule.changeoverMinutes;
  let currentMinutes = parseHHMM(cfg.schedule.firstKickOff);
  let roundNumber = 0;
  let matchCounter = 1;
  let depCounter = 1;

  const matches: MatchRecord[] = [];
  const dependencies: MatchDependencyRecord[] = [];
  const matchIdByCode = new Map<string, string>();
  const scheduleBreaks: ScheduleBreak[] = [];

  const scheduleWave = (wave: PendingMatch[]) => {
    if (wave.length === 0) return;
    // Split wave into slots of at most `fields` matches
    for (let offset = 0; offset < wave.length; offset += fields) {
      const slice = wave.slice(offset, offset + fields);
      roundNumber += 1;
      const startTime = formatHHMM(currentMinutes);
      const endTime = formatHHMM(currentMinutes + dur);

      slice.forEach((pm, idx) => {
        const id = `m${String(matchCounter).padStart(2, '0')}`;
        const field = pm.preferredField && pm.preferredField <= fields ? pm.preferredField : idx + 1;
        matchIdByCode.set(pm.code, id);

        matches.push({
          id,
          tournament_id: cfg.id,
          code: pm.code,
          stage: pm.stage,
          round_number: roundNumber,
          group_id: pm.groupId,
          placement_label: pm.placementLabel,
          placement_winner_rank: pm.placementWinnerRank,
          placement_loser_rank: pm.placementLoserRank,
          field,
          scheduled_time: startTime,
          scheduled_end_time: endTime,
          display_order: matchCounter,
          team_a_id: pm.teamAId,
          team_b_id: pm.teamBId,
          score_a: null,
          score_b: null,
          regular_score_a: null,
          regular_score_b: null,
          status: 'UPCOMING',
          winner_team_id: null,
          tie_break_method: null,
          tie_break_winner_id: null,
          needs_review: 0,
          review_reason: null,
          version: 1,
          created_at: createdAt,
          updated_at: createdAt,
        });

        if (pm.deps) {
          for (const d of pm.deps) {
            const sourceMatchId = d.sourceMatchCode
              ? matchIdByCode.get(d.sourceMatchCode) ?? null
              : null;
            dependencies.push({
              id: depCounter++,
              match_id: id,
              slot: d.slot,
              source_type: d.sourceType,
              source_group_id: d.sourceGroupId ?? null,
              source_rank: d.sourceRank ?? null,
              source_match_id: sourceMatchId,
              placeholder_label: d.placeholder,
            });
          }
        }

        matchCounter += 1;
      });

      currentMinutes += dur + gap;
    }
  };

  // --- 1. Group Stage Scheduling ---
  if (groups.length === 2 && fields >= 2) {
    // Classic side-by-side 2-group scheduling (Group A on Field 1, Group B on Field 2)
    const roundsA = buildRoundRobinRounds(
      teams.filter((t) => t.group_id === groups[0].id).map((t) => t.id)
    ).flat();
    const roundsB = buildRoundRobinRounds(
      teams.filter((t) => t.group_id === groups[1].id).map((t) => t.id)
    ).flat();

    const maxLen = Math.max(roundsA.length, roundsB.length);
    for (let i = 0; i < maxLen; i++) {
      const wave: PendingMatch[] = [];
      if (roundsA[i]) {
        wave.push({
          code: `${groups[0].code}${i + 1}`,
          stage: 'GROUP',
          groupId: groups[0].id,
          placementLabel: null,
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: roundsA[i][0],
          teamBId: roundsA[i][1],
          preferredField: 1,
        });
      }
      if (roundsB[i]) {
        wave.push({
          code: `${groups[1].code}${i + 1}`,
          stage: 'GROUP',
          groupId: groups[1].id,
          placementLabel: null,
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: roundsB[i][0],
          teamBId: roundsB[i][1],
          preferredField: 2,
        });
      }
      scheduleWave(wave);
    }
  } else {
    // Single group (or 1 field): schedule each Berger round cleanly across available fields
    for (const grp of groups) {
      const grpTeamIds = teams.filter((t) => t.group_id === grp.id).map((t) => t.id);
      const grpRounds = buildRoundRobinRounds(grpTeamIds);
      let idxInGrp = 1;
      for (const pairings of grpRounds) {
        const wave: PendingMatch[] = pairings.map(([a, b]) => ({
          code: `${grp.code}${idxInGrp++}`,
          stage: 'GROUP',
          groupId: grp.id,
          placementLabel: null,
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: a,
          teamBId: b,
        }));
        scheduleWave(wave);
      }
    }
  }

  // Helper labels for placeholders
  const grpRankLabel = (rank: number, grp: GroupRecord) =>
    isDe ? `${rank}. ${grp.name}` : `${rank}${ordinalEn(rank)} ${grp.name}`;
  const winLabel = (code: string) => (isDe ? `Sieger ${code}` : `Winner ${code}`);
  const loseLabel = (code: string) => (isDe ? `Verlierer ${code}` : `Loser ${code}`);
  const placeLabel = (winnerRank: number) => {
    if (winnerRank === 1) return isDe ? 'Finale (Platz 1 / 2)' : 'Final (1st / 2nd)';
    return isDe ? `Spiel um Platz ${winnerRank}` : `${winnerRank}${ordinalEn(winnerRank)} Place Match`;
  };

  // --- 2. Knockout Stage Scheduling (based on knockoutFormat) ---
  if (cfg.knockoutFormat !== 'league_only') {
    const grpA = groups[0];
    const grpB = groups[1];

    // Insert Group Stage Break if configured
    if (cfg.schedule.groupStageBreakMinutes > 0) {
      // Back out the trailing changeover gap so break starts cleanly when the last group match ended
      const breakStart = currentMinutes - gap;
      const breakEnd = breakStart + cfg.schedule.groupStageBreakMinutes;
      scheduleBreaks.push({
        id: 'brk_group',
        afterRound: roundNumber,
        startTime: formatHHMM(breakStart),
        endTime: formatHHMM(breakEnd),
        labelKey: 'GROUP_BREAK',
        label: isDe
          ? `${cfg.schedule.groupStageBreakMinutes}-minütige Pause`
          : `${cfg.schedule.groupStageBreakMinutes}-Minute Break`,
        type: 'BREAK',
      });
      currentMinutes = breakEnd;
    }

    if (cfg.knockoutFormat === 'full_8_team_bracket') {
      // Quarterfinals (all 8 teams)
      scheduleWave([
        {
          code: 'QF1',
          stage: 'QUARTERFINAL',
          groupId: null,
          placementLabel: null,
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: 1, placeholder: grpRankLabel(1, grpA) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: 4, placeholder: grpRankLabel(4, grpB) },
          ],
        },
        {
          code: 'QF2',
          stage: 'QUARTERFINAL',
          groupId: null,
          placementLabel: null,
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: 2, placeholder: grpRankLabel(2, grpB) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: 3, placeholder: grpRankLabel(3, grpA) },
          ],
        },
        {
          code: 'QF3',
          stage: 'QUARTERFINAL',
          groupId: null,
          placementLabel: null,
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: 1, placeholder: grpRankLabel(1, grpB) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: 4, placeholder: grpRankLabel(4, grpA) },
          ],
        },
        {
          code: 'QF4',
          stage: 'QUARTERFINAL',
          groupId: null,
          placementLabel: null,
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: 2, placeholder: grpRankLabel(2, grpA) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: 3, placeholder: grpRankLabel(3, grpB) },
          ],
        },
      ]);

      // Semifinals (1-4 & 5-8)
      scheduleWave([
        {
          code: 'SF1',
          stage: 'SEMIFINAL',
          groupId: null,
          placementLabel: isDe ? 'Halbfinale 1 (Plätze 1–4)' : 'Semifinal 1 (Places 1–4)',
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'MATCH_WINNER', sourceMatchCode: 'QF1', placeholder: winLabel('QF1') },
            { slot: 'B', sourceType: 'MATCH_WINNER', sourceMatchCode: 'QF2', placeholder: winLabel('QF2') },
          ],
        },
        {
          code: 'SF2',
          stage: 'SEMIFINAL',
          groupId: null,
          placementLabel: isDe ? 'Halbfinale 2 (Plätze 1–4)' : 'Semifinal 2 (Places 1–4)',
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'MATCH_WINNER', sourceMatchCode: 'QF3', placeholder: winLabel('QF3') },
            { slot: 'B', sourceType: 'MATCH_WINNER', sourceMatchCode: 'QF4', placeholder: winLabel('QF4') },
          ],
        },
        {
          code: 'SF3',
          stage: 'SEMIFINAL',
          groupId: null,
          placementLabel: isDe ? 'Halbfinale 3 (Plätze 5–8)' : 'Semifinal 3 (Places 5–8)',
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'MATCH_LOSER', sourceMatchCode: 'QF1', placeholder: loseLabel('QF1') },
            { slot: 'B', sourceType: 'MATCH_LOSER', sourceMatchCode: 'QF2', placeholder: loseLabel('QF2') },
          ],
        },
        {
          code: 'SF4',
          stage: 'SEMIFINAL',
          groupId: null,
          placementLabel: isDe ? 'Halbfinale 4 (Plätze 5–8)' : 'Semifinal 4 (Places 5–8)',
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'MATCH_LOSER', sourceMatchCode: 'QF3', placeholder: loseLabel('QF3') },
            { slot: 'B', sourceType: 'MATCH_LOSER', sourceMatchCode: 'QF4', placeholder: loseLabel('QF4') },
          ],
        },
      ]);

      if (cfg.schedule.prePlacementBreakMinutes > 0) {
        const breakStart = currentMinutes - gap;
        const breakEnd = breakStart + cfg.schedule.prePlacementBreakMinutes;
        scheduleBreaks.push({
          id: 'brk_buffer',
          afterRound: roundNumber,
          startTime: formatHHMM(breakStart),
          endTime: formatHHMM(breakEnd),
          labelKey: 'BUFFER_BREAK',
          label: isDe
            ? `Puffer / Erholungspause (${cfg.schedule.prePlacementBreakMinutes} Min.)`
            : `Rest & Buffer Break (${cfg.schedule.prePlacementBreakMinutes} min)`,
          type: 'BREAK',
        });
        currentMinutes = breakEnd;
      }

      // Placement Matches (P5/P7 first, then P1 Final & P3)
      scheduleWave([
        {
          code: 'P5',
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(5),
          placementWinnerRank: 5,
          placementLoserRank: 6,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'MATCH_WINNER', sourceMatchCode: 'SF3', placeholder: winLabel('SF3') },
            { slot: 'B', sourceType: 'MATCH_WINNER', sourceMatchCode: 'SF4', placeholder: winLabel('SF4') },
          ],
        },
        {
          code: 'P7',
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(7),
          placementWinnerRank: 7,
          placementLoserRank: 8,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'MATCH_LOSER', sourceMatchCode: 'SF3', placeholder: loseLabel('SF3') },
            { slot: 'B', sourceType: 'MATCH_LOSER', sourceMatchCode: 'SF4', placeholder: loseLabel('SF4') },
          ],
        },
        {
          code: 'P1',
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(1),
          placementWinnerRank: 1,
          placementLoserRank: 2,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'MATCH_WINNER', sourceMatchCode: 'SF1', placeholder: winLabel('SF1') },
            { slot: 'B', sourceType: 'MATCH_WINNER', sourceMatchCode: 'SF2', placeholder: winLabel('SF2') },
          ],
        },
        {
          code: 'P3',
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(3),
          placementWinnerRank: 3,
          placementLoserRank: 4,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'MATCH_LOSER', sourceMatchCode: 'SF1', placeholder: loseLabel('SF1') },
            { slot: 'B', sourceType: 'MATCH_LOSER', sourceMatchCode: 'SF2', placeholder: loseLabel('SF2') },
          ],
        },
      ]);
    } else if (cfg.knockoutFormat === 'top4_semifinals') {
      // Semifinals (top 2 of each group)
      scheduleWave([
        {
          code: 'SF1',
          stage: 'SEMIFINAL',
          groupId: null,
          placementLabel: isDe ? 'Halbfinale 1' : 'Semifinal 1',
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: 1, placeholder: grpRankLabel(1, grpA) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: 2, placeholder: grpRankLabel(2, grpB) },
          ],
        },
        {
          code: 'SF2',
          stage: 'SEMIFINAL',
          groupId: null,
          placementLabel: isDe ? 'Halbfinale 2' : 'Semifinal 2',
          placementWinnerRank: null,
          placementLoserRank: null,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: 1, placeholder: grpRankLabel(1, grpB) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: 2, placeholder: grpRankLabel(2, grpA) },
          ],
        },
      ]);

      if (cfg.schedule.prePlacementBreakMinutes > 0) {
        const breakStart = currentMinutes - gap;
        const breakEnd = breakStart + cfg.schedule.prePlacementBreakMinutes;
        scheduleBreaks.push({
          id: 'brk_buffer',
          afterRound: roundNumber,
          startTime: formatHHMM(breakStart),
          endTime: formatHHMM(breakEnd),
          labelKey: 'BUFFER_BREAK',
          label: isDe
            ? `Puffer / Erholungspause (${cfg.schedule.prePlacementBreakMinutes} Min.)`
            : `Rest & Buffer Break (${cfg.schedule.prePlacementBreakMinutes} min)`,
          type: 'BREAK',
        });
        currentMinutes = breakEnd;
      }

      // Direct placement matches for ranks 3..minSize (e.g. 5th/6th, 7th/8th)
      const minGroupSize = Math.min(cfg.groups[0].teams.length, cfg.groups[1].teams.length);
      const lowerPlacements: PendingMatch[] = [];
      for (let rank = 3; rank <= minGroupSize; rank++) {
        const winnerPlace = rank * 2 - 1;
        lowerPlacements.push({
          code: `P${winnerPlace}`,
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(winnerPlace),
          placementWinnerRank: winnerPlace,
          placementLoserRank: winnerPlace + 1,
          teamAId: null,
          teamBId: null,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: rank, placeholder: grpRankLabel(rank, grpA) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: rank, placeholder: grpRankLabel(rank, grpB) },
          ],
        });
      }
      if (lowerPlacements.length > 0) {
        scheduleWave(lowerPlacements);
      }

      // Final & 3rd Place
      scheduleWave([
        {
          code: 'P1',
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(1),
          placementWinnerRank: 1,
          placementLoserRank: 2,
          teamAId: null,
          teamBId: null,
          preferredField: 1,
          deps: [
            { slot: 'A', sourceType: 'MATCH_WINNER', sourceMatchCode: 'SF1', placeholder: winLabel('SF1') },
            { slot: 'B', sourceType: 'MATCH_WINNER', sourceMatchCode: 'SF2', placeholder: winLabel('SF2') },
          ],
        },
        {
          code: 'P3',
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(3),
          placementWinnerRank: 3,
          placementLoserRank: 4,
          teamAId: null,
          teamBId: null,
          preferredField: 2,
          deps: [
            { slot: 'A', sourceType: 'MATCH_LOSER', sourceMatchCode: 'SF1', placeholder: loseLabel('SF1') },
            { slot: 'B', sourceType: 'MATCH_LOSER', sourceMatchCode: 'SF2', placeholder: loseLabel('SF2') },
          ],
        },
      ]);
    } else if (cfg.knockoutFormat === 'direct_placement') {
      const size = cfg.groups[0].teams.length;
      const placementWave: PendingMatch[] = [];
      // Schedule lower placements first so Final (1A vs 1B) finishes last
      for (let rank = size; rank >= 1; rank--) {
        const winnerPlace = rank * 2 - 1;
        placementWave.push({
          code: `P${winnerPlace}`,
          stage: 'PLACEMENT',
          groupId: null,
          placementLabel: placeLabel(winnerPlace),
          placementWinnerRank: winnerPlace,
          placementLoserRank: winnerPlace + 1,
          teamAId: null,
          teamBId: null,
          deps: [
            { slot: 'A', sourceType: 'GROUP_RANK', sourceGroupId: grpA.id, sourceRank: rank, placeholder: grpRankLabel(rank, grpA) },
            { slot: 'B', sourceType: 'GROUP_RANK', sourceGroupId: grpB.id, sourceRank: rank, placeholder: grpRankLabel(rank, grpB) },
          ],
        });
      }
      scheduleWave(placementWave);
    }
  }

  // Optional Award Ceremony after final round
  let expectedEndMinutes = currentMinutes - gap;
  if (cfg.schedule.awardCeremonyMinutes > 0) {
    const ceremonyStart = currentMinutes;
    const ceremonyEnd = ceremonyStart + cfg.schedule.awardCeremonyMinutes;
    scheduleBreaks.push({
      id: 'brk_ceremony',
      afterRound: roundNumber,
      startTime: formatHHMM(ceremonyStart),
      endTime: formatHHMM(ceremonyEnd),
      labelKey: 'CEREMONY',
      label: isDe ? 'Siegerehrung — Pokale für alle Mannschaften' : 'Award Ceremony — Trophies for all teams',
      type: 'CEREMONY',
    });
    expectedEndMinutes = ceremonyEnd;
  }

  const runtimeConfig: TournamentConfig = {
    category: cfg.category,
    timezone: cfg.timezone,
    language: cfg.language,
    knockoutFormat: cfg.knockoutFormat,
    theme: cfg.theme,
    arrivalTime: cfg.schedule.arrivalTime,
    firstKickOff: cfg.schedule.firstKickOff,
    expectedEnd: formatHHMM(expectedEndMinutes),
    matchDurationMinutes: cfg.schedule.matchDurationMinutes,
    changeoverMinutes: cfg.schedule.changeoverMinutes,
    fields: cfg.schedule.fields,
    points: cfg.rules.points,
    tieBreakOrder: cfg.rules.tieBreakOrder,
    groupTieBreakFinalMethod: cfg.rules.groupTieBreakFinalMethod,
    knockoutTieBreakMethods: cfg.rules.knockoutTieBreakMethods,
    knockoutTieBreakBonusGoal: cfg.rules.knockoutTieBreakBonusGoal,
    scheduleBreaks,
  };

  const tournament: TournamentRecord = {
    id: cfg.id,
    name: cfg.name,
    organizer: cfg.organizer,
    event_date: cfg.eventDate,
    venue: cfg.venue,
    config_json: JSON.stringify(runtimeConfig),
    state_version: 1,
    updated_at: createdAt,
  };

  return { tournament, groups, teams, matches, dependencies };
}

function ordinalEn(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return 'th';
  switch (n % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

export function renderSeedSql(seed: GeneratedTournamentSeed): string {
  const lines: string[] = [
    `-- Auto-generated from tournament.config.json by "npm run generate:tournament"`,
    `-- Tournament: ${seed.tournament.name} (${seed.tournament.event_date})`,
    '',
    `INSERT OR IGNORE INTO tournaments (id, name, organizer, event_date, venue, config_json, state_version, updated_at) VALUES (`,
    `  ${escapeSql(seed.tournament.id)},`,
    `  ${escapeSql(seed.tournament.name)},`,
    `  ${escapeSql(seed.tournament.organizer)},`,
    `  ${escapeSql(seed.tournament.event_date)},`,
    `  ${escapeSql(seed.tournament.venue)},`,
    `  ${escapeSql(seed.tournament.config_json)},`,
    `  1,`,
    `  ${escapeSql(seed.tournament.updated_at)}`,
    `);`,
    '',
    `INSERT OR IGNORE INTO groups (id, tournament_id, code, name, display_order) VALUES`,
    seed.groups
      .map(
        (g) =>
          `  (${escapeSql(g.id)}, ${escapeSql(g.tournament_id)}, ${escapeSql(g.code)}, ${escapeSql(g.name)}, ${g.display_order})`
      )
      .join(',\n') + ';',
    '',
    `INSERT OR IGNORE INTO teams (id, tournament_id, group_id, name, short_name, seed_order) VALUES`,
    seed.teams
      .map(
        (t) =>
          `  (${escapeSql(t.id)}, ${escapeSql(t.tournament_id)}, ${escapeSql(t.group_id)}, ${escapeSql(t.name)}, ${escapeSql(t.short_name)}, ${t.seed_order})`
      )
      .join(',\n') + ';',
    '',
    `INSERT OR IGNORE INTO matches (id, tournament_id, code, stage, round_number, group_id, placement_label, placement_winner_rank, placement_loser_rank, field, scheduled_time, scheduled_end_time, display_order, team_a_id, team_b_id, status, version, created_at, updated_at) VALUES`,
    seed.matches
      .map(
        (m) =>
          `  (${escapeSql(m.id)}, ${escapeSql(m.tournament_id)}, ${escapeSql(m.code)}, ${escapeSql(m.stage)}, ${m.round_number}, ${escapeSql(m.group_id)}, ${escapeSql(m.placement_label)}, ${sqlNum(m.placement_winner_rank)}, ${sqlNum(m.placement_loser_rank)}, ${m.field}, ${escapeSql(m.scheduled_time)}, ${escapeSql(m.scheduled_end_time)}, ${m.display_order}, ${escapeSql(m.team_a_id)}, ${escapeSql(m.team_b_id)}, 'UPCOMING', 1, ${escapeSql(m.created_at)}, ${escapeSql(m.updated_at)})`
      )
      .join(',\n') + ';',
  ];

  if (seed.dependencies.length > 0) {
    lines.push(
      '',
      `INSERT OR IGNORE INTO match_dependencies (match_id, slot, source_type, source_group_id, source_rank, source_match_id, placeholder_label) VALUES`,
      seed.dependencies
        .map(
          (d) =>
            `  (${escapeSql(d.match_id)}, ${escapeSql(d.slot)}, ${escapeSql(d.source_type)}, ${escapeSql(d.source_group_id)}, ${sqlNum(d.source_rank)}, ${escapeSql(d.source_match_id)}, ${escapeSql(d.placeholder_label)})`
        )
        .join(',\n') + ';'
    );
  }

  lines.push('');
  return lines.join('\n');
}
