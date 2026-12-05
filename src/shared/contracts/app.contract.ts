import { z } from 'zod';

export const AppInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  platform: z.string(),
});

export type AppInfoPayload = z.infer<typeof AppInfoSchema>;
