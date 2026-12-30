import { z } from 'zod';
import type { TournamentInputConfig } from './types';

const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code like #0B1F3A');

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM (24-hour format)');

export const tournamentInputConfigSchema: z.ZodType<TournamentInputConfig, z.ZodTypeDef, unknown> = z
  .object({
    id: z
      .string()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9-]+$/, 'Tournament id must be lowercase alphanumeric + hyphens'),
    name: z.string().min(2).max(100),
    organizer: z.string().min(2).max(100),
    category: z.string().min(1).max(60),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'eventDate must be YYYY-MM-DD'),
    timezone: z.string().min(2).max(64).default('Europe/Berlin'),
    venue: z.string().min(2).max(150),
    language: z.enum(['en', 'de']).default('en'),
    theme: z.object({
      primaryColor: hexColorSchema,
      accentColor: hexColorSchema,
      logoPath: z.string().min(1).default('/icons/club-logo.svg'),
      introAnimation: z.boolean().default(true),
    }),
    schedule: z.object({
      arrivalTime: timeSchema,
      firstKickOff: timeSchema,
      matchDurationMinutes: z.number().int().min(3).max(45),
      changeoverMinutes: z.number().int().min(0).max(20),
      fields: z.number().int().min(1).max(4),
      groupStageBreakMinutes: z.number().int().min(0).max(60).default(10),
      prePlacementBreakMinutes: z.number().int().min(0).max(30).default(5),
      awardCeremonyMinutes: z.number().int().min(0).max(60).default(15),
    }),
    rules: z.object({
      points: z.object({
        win: z.number().int().min(1).max(10),
        draw: z.number().int().min(0).max(10),
        loss: z.number().int().min(0).max(10),
      }),
      tieBreakOrder: z.array(z.string()).min(1),
      groupTieBreakFinalMethod: z.enum(['ROCK_PAPER_SCISSORS', 'DRAW']).default('ROCK_PAPER_SCISSORS'),
      knockoutTieBreakMethods: z
        .array(z.enum(['GOLDEN_GOAL', 'ROCK_PAPER_SCISSORS', 'PENALTIES']))
        .min(1),
      knockoutTieBreakBonusGoal: z.union([z.literal(0), z.literal(1)]).default(1),
    }),
    knockoutFormat: z.enum([
      'full_8_team_bracket',
      'top4_semifinals',
      'direct_placement',
      'league_only',
    ]),
    groups: z
      .array(
        z.object({
          code: z.string().min(1).max(6),
          name: z.string().min(1).max(50),
          teams: z
            .array(
              z.object({
                name: z.string().min(1).max(60),
                shortName: z.string().min(1).max(24).optional(),
              })
            )
            .min(3)
            .max(10),
        })
      )
      .min(1)
      .max(2),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.knockoutFormat === 'full_8_team_bracket') {
      if (cfg.groups.length !== 2 || cfg.groups[0].teams.length !== 4 || cfg.groups[1].teams.length !== 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'full_8_team_bracket requires exactly 2 groups of 4 teams.',
        });
      }
    }
    if (cfg.knockoutFormat === 'top4_semifinals' || cfg.knockoutFormat === 'direct_placement') {
      if (cfg.groups.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${cfg.knockoutFormat} requires exactly 2 groups.`,
        });
      }
    }
    if (cfg.knockoutFormat === 'direct_placement' && cfg.groups.length === 2) {
      if (cfg.groups[0].teams.length !== cfg.groups[1].teams.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'direct_placement requires both groups to have the same number of teams.',
        });
      }
    }
  });
