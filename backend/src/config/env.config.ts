import { z } from 'zod';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load .env explicitly for local runtime. Hosting environments will inject these directly.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'staging']).default('development'),
    PORT: z.string().transform(Number).default('8000'),
    SOCKET_PORT: z.string().transform(Number).default('5001'),
    DATABASE_URL: z.string().url(),
    REDIS_URL: z.string().url(),
    FIREBASE_PROJECT_ID: z.string().optional(),
    FIREBASE_PRIVATE_KEY: z.string().optional(),
    FIREBASE_CLIENT_EMAIL: z.string().optional(),
    FIREBASE_SERVICE_ACCOUNT_BASE64: z.string().optional(),
    META_ACCESS_TOKEN: z.string().optional(),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    CORS_ORIGINS: z.string().default('http://localhost:3000,https://whatsapp-api-frontend-drab.vercel.app'),
    ENCRYPTION_KEY: z.string().length(64, 'Encryption key must be exactly 32 bytes (64 hex characters)'),
    // Storage (Neon Object Storage or AWS S3)
    // Neon: set STORAGE_ENDPOINT, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY, STORAGE_BUCKET, STORAGE_REGION
    // AWS S3: set AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_BUCKET
    STORAGE_ENDPOINT: z.string().url().optional(),
    STORAGE_ACCESS_KEY_ID: z.string().optional(),
    STORAGE_SECRET_ACCESS_KEY: z.string().optional(),
    STORAGE_BUCKET: z.string().optional(),
    STORAGE_REGION: z.string().optional(),
    AWS_REGION: z.string().default('us-east-1'),
    AWS_ACCESS_KEY_ID: z.string().optional(),
    AWS_SECRET_ACCESS_KEY: z.string().optional(),
    AWS_S3_BUCKET: z.string().optional(),
});

const validateEnv = () => {
    try {
        const _env = envSchema.parse(process.env);

        // Parse CORS origins if it's a comma-separated string
        const parsedOrigins = _env.CORS_ORIGINS.includes(',')
            ? _env.CORS_ORIGINS.split(',').map(o => o.trim())
            : [_env.CORS_ORIGINS];

        return {
            ..._env,
            CORS_ORIGINS: parsedOrigins,
            isProd: _env.NODE_ENV === 'production',
            isDev: _env.NODE_ENV === 'development',
            isStaging: _env.NODE_ENV === 'staging',
        };
    } catch (error) {
        if (error instanceof z.ZodError) {
            console.error('❌ Invalid environment variables:', error.format());
            process.exit(1);
        }
        throw error;
    }
};

export const env = validateEnv();