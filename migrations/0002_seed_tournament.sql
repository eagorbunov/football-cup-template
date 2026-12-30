-- Auto-generated from tournament.config.json by "npm run generate:tournament"
-- Tournament: Youth Football Cup 2026 (2026-12-12)

INSERT OR IGNORE INTO tournaments (id, name, organizer, event_date, venue, config_json, state_version, updated_at) VALUES (
  'youth-cup-2026',
  'Youth Football Cup 2026',
  'TSV Lions',
  '2026-12-12',
  'Sports Hall Main Street 10, Sample City',
  '{"category":"U9 · FUNino 4v4","timezone":"Europe/Berlin","language":"en","knockoutFormat":"full_8_team_bracket","theme":{"primaryColor":"#0B1F3A","accentColor":"#D6001C","logoPath":"/icons/club-logo.svg","introAnimation":true},"arrivalTime":"14:00","firstKickOff":"14:45","expectedEnd":"17:21","matchDurationMinutes":8,"changeoverMinutes":3,"fields":2,"points":{"win":3,"draw":1,"loss":0},"tieBreakOrder":["points","gd","gf","head_to_head","manual"],"groupTieBreakFinalMethod":"ROCK_PAPER_SCISSORS","knockoutTieBreakMethods":["GOLDEN_GOAL","ROCK_PAPER_SCISSORS"],"knockoutTieBreakBonusGoal":1,"scheduleBreaks":[{"id":"brk_group","afterRound":6,"startTime":"15:48","endTime":"15:58","labelKey":"GROUP_BREAK","label":"10-Minute Break","type":"BREAK"},{"id":"brk_buffer","afterRound":10,"startTime":"16:39","endTime":"16:44","labelKey":"BUFFER_BREAK","label":"Rest & Buffer Break (5 min)","type":"BREAK"},{"id":"brk_ceremony","afterRound":12,"startTime":"17:06","endTime":"17:21","labelKey":"CEREMONY","label":"Award Ceremony — Trophies for all teams","type":"CEREMONY"}]}',
  1,
  '2026-12-22T16:46:35.265Z'
);

INSERT OR IGNORE INTO groups (id, tournament_id, code, name, display_order) VALUES
  ('grp_a', 'youth-cup-2026', 'A', 'Group A', 1),
  ('grp_b', 'youth-cup-2026', 'B', 'Group B', 2);

INSERT OR IGNORE INTO teams (id, tournament_id, group_id, name, short_name, seed_order) VALUES
  ('team_01', 'youth-cup-2026', 'grp_a', 'FC Eagles', 'Eagles', 1),
  ('team_02', 'youth-cup-2026', 'grp_a', 'SV Tigers', 'Tigers', 2),
  ('team_03', 'youth-cup-2026', 'grp_a', 'United Stars', 'Stars', 3),
  ('team_04', 'youth-cup-2026', 'grp_a', 'VfB Falcons', 'Falcons', 4),
  ('team_05', 'youth-cup-2026', 'grp_b', 'SC Sharks', 'Sharks', 1),
  ('team_06', 'youth-cup-2026', 'grp_b', 'FC Wolves', 'Wolves', 2),
  ('team_07', 'youth-cup-2026', 'grp_b', 'TSV Lions', 'Lions', 3),
  ('team_08', 'youth-cup-2026', 'grp_b', 'SG Hawks', 'Hawks', 4);

INSERT OR IGNORE INTO matches (id, tournament_id, code, stage, round_number, group_id, placement_label, placement_winner_rank, placement_loser_rank, field, scheduled_time, scheduled_end_time, display_order, team_a_id, team_b_id, status, version, created_at, updated_at) VALUES
  ('m01', 'youth-cup-2026', 'A1', 'GROUP', 1, 'grp_a', NULL, NULL, NULL, 1, '14:45', '14:53', 1, 'team_01', 'team_04', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m02', 'youth-cup-2026', 'B1', 'GROUP', 1, 'grp_b', NULL, NULL, NULL, 2, '14:45', '14:53', 2, 'team_05', 'team_08', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m03', 'youth-cup-2026', 'A2', 'GROUP', 2, 'grp_a', NULL, NULL, NULL, 1, '14:56', '15:04', 3, 'team_02', 'team_03', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m04', 'youth-cup-2026', 'B2', 'GROUP', 2, 'grp_b', NULL, NULL, NULL, 2, '14:56', '15:04', 4, 'team_06', 'team_07', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m05', 'youth-cup-2026', 'A3', 'GROUP', 3, 'grp_a', NULL, NULL, NULL, 1, '15:07', '15:15', 5, 'team_03', 'team_01', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m06', 'youth-cup-2026', 'B3', 'GROUP', 3, 'grp_b', NULL, NULL, NULL, 2, '15:07', '15:15', 6, 'team_07', 'team_05', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m07', 'youth-cup-2026', 'A4', 'GROUP', 4, 'grp_a', NULL, NULL, NULL, 1, '15:18', '15:26', 7, 'team_02', 'team_04', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m08', 'youth-cup-2026', 'B4', 'GROUP', 4, 'grp_b', NULL, NULL, NULL, 2, '15:18', '15:26', 8, 'team_06', 'team_08', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m09', 'youth-cup-2026', 'A5', 'GROUP', 5, 'grp_a', NULL, NULL, NULL, 1, '15:29', '15:37', 9, 'team_01', 'team_02', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m10', 'youth-cup-2026', 'B5', 'GROUP', 5, 'grp_b', NULL, NULL, NULL, 2, '15:29', '15:37', 10, 'team_05', 'team_06', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m11', 'youth-cup-2026', 'A6', 'GROUP', 6, 'grp_a', NULL, NULL, NULL, 1, '15:40', '15:48', 11, 'team_03', 'team_04', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m12', 'youth-cup-2026', 'B6', 'GROUP', 6, 'grp_b', NULL, NULL, NULL, 2, '15:40', '15:48', 12, 'team_07', 'team_08', 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m13', 'youth-cup-2026', 'QF1', 'QUARTERFINAL', 7, NULL, NULL, NULL, NULL, 1, '15:58', '16:06', 13, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m14', 'youth-cup-2026', 'QF2', 'QUARTERFINAL', 7, NULL, NULL, NULL, NULL, 2, '15:58', '16:06', 14, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m15', 'youth-cup-2026', 'QF3', 'QUARTERFINAL', 8, NULL, NULL, NULL, NULL, 1, '16:09', '16:17', 15, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m16', 'youth-cup-2026', 'QF4', 'QUARTERFINAL', 8, NULL, NULL, NULL, NULL, 2, '16:09', '16:17', 16, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m17', 'youth-cup-2026', 'SF1', 'SEMIFINAL', 9, NULL, 'Semifinal 1 (Places 1–4)', NULL, NULL, 1, '16:20', '16:28', 17, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m18', 'youth-cup-2026', 'SF2', 'SEMIFINAL', 9, NULL, 'Semifinal 2 (Places 1–4)', NULL, NULL, 2, '16:20', '16:28', 18, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m19', 'youth-cup-2026', 'SF3', 'SEMIFINAL', 10, NULL, 'Semifinal 3 (Places 5–8)', NULL, NULL, 1, '16:31', '16:39', 19, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m20', 'youth-cup-2026', 'SF4', 'SEMIFINAL', 10, NULL, 'Semifinal 4 (Places 5–8)', NULL, NULL, 2, '16:31', '16:39', 20, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m21', 'youth-cup-2026', 'P5', 'PLACEMENT', 11, NULL, '5th Place Match', 5, 6, 1, '16:44', '16:52', 21, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m22', 'youth-cup-2026', 'P7', 'PLACEMENT', 11, NULL, '7th Place Match', 7, 8, 2, '16:44', '16:52', 22, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m23', 'youth-cup-2026', 'P1', 'PLACEMENT', 12, NULL, 'Final (1st / 2nd)', 1, 2, 1, '16:55', '17:03', 23, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z'),
  ('m24', 'youth-cup-2026', 'P3', 'PLACEMENT', 12, NULL, '3rd Place Match', 3, 4, 2, '16:55', '17:03', 24, NULL, NULL, 'UPCOMING', 1, '2026-12-22T16:46:35.265Z', '2026-12-22T16:46:35.265Z');

INSERT OR IGNORE INTO match_dependencies (match_id, slot, source_type, source_group_id, source_rank, source_match_id, placeholder_label) VALUES
  ('m13', 'A', 'GROUP_RANK', 'grp_a', 1, NULL, '1st Group A'),
  ('m13', 'B', 'GROUP_RANK', 'grp_b', 4, NULL, '4th Group B'),
  ('m14', 'A', 'GROUP_RANK', 'grp_b', 2, NULL, '2nd Group B'),
  ('m14', 'B', 'GROUP_RANK', 'grp_a', 3, NULL, '3rd Group A'),
  ('m15', 'A', 'GROUP_RANK', 'grp_b', 1, NULL, '1st Group B'),
  ('m15', 'B', 'GROUP_RANK', 'grp_a', 4, NULL, '4th Group A'),
  ('m16', 'A', 'GROUP_RANK', 'grp_a', 2, NULL, '2nd Group A'),
  ('m16', 'B', 'GROUP_RANK', 'grp_b', 3, NULL, '3rd Group B'),
  ('m17', 'A', 'MATCH_WINNER', NULL, NULL, 'm13', 'Winner QF1'),
  ('m17', 'B', 'MATCH_WINNER', NULL, NULL, 'm14', 'Winner QF2'),
  ('m18', 'A', 'MATCH_WINNER', NULL, NULL, 'm15', 'Winner QF3'),
  ('m18', 'B', 'MATCH_WINNER', NULL, NULL, 'm16', 'Winner QF4'),
  ('m19', 'A', 'MATCH_LOSER', NULL, NULL, 'm13', 'Loser QF1'),
  ('m19', 'B', 'MATCH_LOSER', NULL, NULL, 'm14', 'Loser QF2'),
  ('m20', 'A', 'MATCH_LOSER', NULL, NULL, 'm15', 'Loser QF3'),
  ('m20', 'B', 'MATCH_LOSER', NULL, NULL, 'm16', 'Loser QF4'),
  ('m21', 'A', 'MATCH_WINNER', NULL, NULL, 'm19', 'Winner SF3'),
  ('m21', 'B', 'MATCH_WINNER', NULL, NULL, 'm20', 'Winner SF4'),
  ('m22', 'A', 'MATCH_LOSER', NULL, NULL, 'm19', 'Loser SF3'),
  ('m22', 'B', 'MATCH_LOSER', NULL, NULL, 'm20', 'Loser SF4'),
  ('m23', 'A', 'MATCH_WINNER', NULL, NULL, 'm17', 'Winner SF1'),
  ('m23', 'B', 'MATCH_WINNER', NULL, NULL, 'm18', 'Winner SF2'),
  ('m24', 'A', 'MATCH_LOSER', NULL, NULL, 'm17', 'Loser SF1'),
  ('m24', 'B', 'MATCH_LOSER', NULL, NULL, 'm18', 'Loser SF2');
