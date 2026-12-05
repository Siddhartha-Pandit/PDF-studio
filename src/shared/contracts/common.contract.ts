import { z } from 'zod';

export const BoundingBoxSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
});

export const AppErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  cause: z.unknown().optional(),
});

export function createResultSchema<T extends z.ZodTypeAny>(valueSchema: T) {
  return z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), value: valueSchema }),
    z.object({ ok: z.literal(false), error: AppErrorSchema }),
  ]);
}

export const JobProgressSchema = z.object({
  jobId: z.string(),
  stage: z.string(),
  percent: z.number().min(0).max(100),
  message: z.string().optional(),
});

export type BoundingBoxPayload = z.infer<typeof BoundingBoxSchema>;
export type JobProgressPayload = z.infer<typeof JobProgressSchema>;
