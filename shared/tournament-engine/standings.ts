import type {
  ComputedGroupStandings,
  GroupRecord,
  GroupTieBreakOverrideRecord,
  MatchRecord,
  StandingRow,
  TeamRecord,
  TournamentConfig,
  UnresolvedTieGroup,
} from './types';

interface MutableStats {
  team: TeamRecord;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  decidedByManual: boolean;
}

function partitionByMetric<T>(items: T[], getMetric: (item: T) => number): T[][] {
  if (items.length <= 1) return [items];
  const sorted = [...items].sort((a, b) => getMetric(b) - getMetric(a));
  const groups: T[][] = [];
  let current: T[] = [sorted[0]];
  let currentVal = getMetric(sorted[0]);

  for (let i = 1; i < sorted.length; i++) {
    const val = getMetric(sorted[i]);
    if (val === currentVal) {
      current.push(sorted[i]);
    } else {
      groups.push(current);
      current = [sorted[i]];
      currentVal = val;
    }
  }
  groups.push(current);
  return groups;
}

function allPairsPlayed(teamIds: Set<string>, finishedMatches: MatchRecord[]): boolean {
  const ids = [...teamIds];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i];
      const b = ids[j];
      const played = finishedMatches.some(
        (m) =>
          (m.team_a_id === a && m.team_b_id === b) ||
          (m.team_a_id === b && m.team_b_id === a)
      );
      if (!played) return false;
    }
  }
  return true;
}

function applyHeadToHead(
  bucket: MutableStats[],
  finishedMatches: MatchRecord[],
  pointsCfg: TournamentConfig['points']
): MutableStats[][] {
  if (bucket.length <= 1) return [bucket];

  const teamIdSet = new Set(bucket.map((b) => b.team.id));
  if (!allPairsPlayed(teamIdSet, finishedMatches)) {
    return [bucket];
  }

  const miniMatches = finishedMatches.filter(
    (m) => m.team_a_id && m.team_b_id && teamIdSet.has(m.team_a_id) && teamIdSet.has(m.team_b_id)
  );

  const miniStats = new Map<string, { points: number; gd: number; gf: number }>();
  for (const item of bucket) {
    miniStats.set(item.team.id, { points: 0, gd: 0, gf: 0 });
  }

  for (const m of miniMatches) {
    if (m.score_a === null || m.score_b === null || !m.team_a_id || !m.team_b_id) continue;
    const statA = miniStats.get(m.team_a_id)!;
    const statB = miniStats.get(m.team_b_id)!;
    statA.gf += m.score_a;
    statA.gd += m.score_a - m.score_b;
    statB.gf += m.score_b;
    statB.gd += m.score_b - m.score_a;
    if (m.score_a > m.score_b) {
      statA.points += pointsCfg.win;
      statB.points += pointsCfg.loss;
    } else if (m.score_b > m.score_a) {
      statB.points += pointsCfg.win;
      statA.points += pointsCfg.loss;
    } else {
      statA.points += pointsCfg.draw;
      statB.points += pointsCfg.draw;
    }
  }

  let subBuckets = partitionByMetric(bucket, (item) => miniStats.get(item.team.id)!.points);
  subBuckets = subBuckets.flatMap((sb) =>
    partitionByMetric(sb, (item) => miniStats.get(item.team.id)!.gd)
  );
  subBuckets = subBuckets.flatMap((sb) =>
    partitionByMetric(sb, (item) => miniStats.get(item.team.id)!.gf)
  );

  if (subBuckets.length > 1) {
    return subBuckets.flatMap((sb) =>
      sb.length > 1 ? applyHeadToHead(sb, finishedMatches, pointsCfg) : [sb]
    );
  }

  return subBuckets;
}

function applyManualOverride(
  bucket: MutableStats[],
  overrides: GroupTieBreakOverrideRecord[]
): MutableStats[][] {
  if (bucket.length <= 1) return [bucket];

  const overrideMap = new Map<string, number>();
  for (const ov of overrides) {
    overrideMap.set(ov.team_id, ov.manual_priority);
  }

  const priorities: number[] = [];
  for (const item of bucket) {
    const prio = overrideMap.get(item.team.id);
    if (prio === undefined) return [bucket];
    priorities.push(prio);
  }

  if (new Set(priorities).size !== bucket.length) {
    return [bucket];
  }

  const sorted = [...bucket].sort(
    (a, b) => overrideMap.get(a.team.id)! - overrideMap.get(b.team.id)!
  );
  for (const item of sorted) {
    item.decidedByManual = true;
  }
  return sorted.map((item) => [item]);
}

export function computeGroupStandings(
  group: GroupRecord,
  groupTeams: TeamRecord[],
  groupMatches: MatchRecord[],
  overrides: GroupTieBreakOverrideRecord[],
  config: TournamentConfig
): ComputedGroupStandings {
  const statsMap = new Map<string, MutableStats>();
  const orderedTeams = [...groupTeams].sort((a, b) => a.seed_order - b.seed_order);

  for (const team of orderedTeams) {
    statsMap.set(team.id, {
      team,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
      decidedByManual: false,
    });
  }

  const finishedMatches = groupMatches.filter(
    (m) => m.status === 'FINISHED' && m.score_a !== null && m.score_b !== null
  );

  for (const m of finishedMatches) {
    if (!m.team_a_id || !m.team_b_id || m.score_a === null || m.score_b === null) continue;
    const statA = statsMap.get(m.team_a_id);
    const statB = statsMap.get(m.team_b_id);
    if (!statA || !statB) continue;

    statA.played += 1;
    statB.played += 1;
    statA.gf += m.score_a;
    statA.ga += m.score_b;
    statA.gd = statA.gf - statA.ga;
    statB.gf += m.score_b;
    statB.ga += m.score_a;
    statB.gd = statB.gf - statB.ga;

    if (m.score_a > m.score_b) {
      statA.wins += 1;
      statA.points += config.points.win;
      statB.losses += 1;
      statB.points += config.points.loss;
    } else if (m.score_b > m.score_a) {
      statB.wins += 1;
      statB.points += config.points.win;
      statA.losses += 1;
      statA.points += config.points.loss;
    } else {
      statA.draws += 1;
      statA.points += config.points.draw;
      statB.draws += 1;
      statB.points += config.points.draw;
    }
  }

  let buckets: MutableStats[][] = [[...statsMap.values()]];

  for (const criterion of config.tieBreakOrder) {
    if (criterion === 'points') {
      buckets = buckets.flatMap((b) => partitionByMetric(b, (s) => s.points));
    } else if (criterion === 'gd') {
      buckets = buckets.flatMap((b) => partitionByMetric(b, (s) => s.gd));
    } else if (criterion === 'gf') {
      buckets = buckets.flatMap((b) => partitionByMetric(b, (s) => s.gf));
    } else if (criterion === 'head_to_head') {
      buckets = buckets.flatMap((b) => applyHeadToHead(b, finishedMatches, config.points));
    } else if (criterion === 'manual' || criterion === 'manual_rps' || criterion === 'manual_override') {
      buckets = buckets.flatMap((b) => applyManualOverride(b, overrides));
    }
  }

  const totalMatches = groupMatches.length;
  const isComplete = totalMatches > 0 && finishedMatches.length === totalMatches;

  const rows: StandingRow[] = [];
  const unresolvedTies: UnresolvedTieGroup[] = [];
  let currentRank = 1;

  for (const bucket of buckets) {
    const displayOrdered = [...bucket].sort((a, b) => a.team.seed_order - b.team.seed_order);
    const isUnresolved = isComplete && displayOrdered.length > 1;

    if (isUnresolved) {
      unresolvedTies.push({
        rankStart: currentRank,
        rankEnd: currentRank + displayOrdered.length - 1,
        teamIds: displayOrdered.map((s) => s.team.id),
        teamNames: displayOrdered.map((s) => s.team.name),
      });
    }

    for (const s of displayOrdered) {
      rows.push({
        teamId: s.team.id,
        teamName: s.team.name,
        shortName: s.team.short_name,
        position: currentRank,
        played: s.played,
        wins: s.wins,
        draws: s.draws,
        losses: s.losses,
        gf: s.gf,
        ga: s.ga,
        gd: s.gd,
        points: s.points,
        isTiedUnresolved: isUnresolved,
        decidedByManual: s.decidedByManual,
      });
    }

    currentRank += displayOrdered.length;
  }

  return {
    groupId: group.id,
    groupCode: group.code,
    groupName: group.name,
    matchesPlayed: finishedMatches.length,
    totalMatches,
    isComplete,
    hasUnresolvedTie: unresolvedTies.length > 0,
    unresolvedTies,
    rows,
  };
}
