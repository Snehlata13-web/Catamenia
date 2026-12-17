import { z } from 'zod';

const shortText = z.string().trim().min(1).max(300);

const mealAuditSchema = z.object({
  verdict: z.enum(['good', 'okay', 'needs_changes']),
  eat: z.array(shortText).max(6),
  avoid: z.array(shortText).max(6),
  tweaks: z.array(shortText).max(6),
});

/** The part of a plan written by the coach (AI or rule-based fallback); everything else is computed. */
export const coachOutputSchema = z.object({
  insight: z.string().trim().min(1).max(500),
  menuAudit: z.object({
    breakfast: mealAuditSchema,
    lunch: mealAuditSchema,
    snack: mealAuditSchema,
    dinner: mealAuditSchema,
  }),
  encouragement: z.string().trim().min(1).max(300),
});
