import 'dotenv/config';
import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGO_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/nearbuzz'),
    JWT_SECRET: z
      .string()
      .min(32, 'JWT_SECRET must be at least 32 characters')
      .refine((v) => !v.startsWith('change-me'), 'JWT_SECRET is still the .env.example placeholder; generate a real one'),
    CLIENT_ORIGIN: z
      .string()
      .url()
      .refine((v) => !v.includes('*'), 'CLIENT_ORIGIN must be an exact origin, not a wildcard')
      .transform((v) => v.replace(/\/+$/, '')),
    // Optional: without them, free events work and paid checkout is unavailable.
    RAZORPAY_KEY_ID: z.preprocess(
      (v) => v || undefined,
      z.string().startsWith('rzp_test_', 'Only Razorpay test keys (rzp_test_…) are allowed').optional(),
    ),
    RAZORPAY_KEY_SECRET: z.preprocess((v) => v || undefined, z.string().optional()),
    // How many reverse proxies are in front; 0 means visitors connect directly.
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    // 'simulated' is a pretend gateway for development: no account, no money.
    PAYMENTS_MODE: z.preprocess((v) => v || undefined, z.enum(['razorpay', 'simulated']).default('razorpay')),
    // For a public demo only: lets simulated payments run in production, so tickets cost nothing.
    DEMO_MODE: z.preprocess((v) => v === 'true', z.boolean()),
  })
  .refine((e) => !(e.NODE_ENV === 'production' && e.PAYMENTS_MODE === 'simulated' && !e.DEMO_MODE), {
    message: 'Simulated payments would give away paid tickets, so they are not allowed in production (set DEMO_MODE=true for a demo site)',
    path: ['PAYMENTS_MODE'],
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const isSimulatedPayments = env.PAYMENTS_MODE === 'simulated';
