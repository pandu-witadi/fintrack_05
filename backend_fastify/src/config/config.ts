import 'dotenv/config';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const bool = (def: 'true' | 'false') =>
    z.enum(['true', 'false']).default(def).transform((v) => v === 'true');

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '../..');

const schema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().default(3000),
    HOST: z.string().default('0.0.0.0'),
    MONGODB_URI: z.string().min(1),
    CLIENT_URLS: z
        .string()
        .default('')
        .transform((s) => s.split(',').map((v) => v.trim()).filter(Boolean)),
    SERVE_CLIENT: bool('false'),
    CLIENT_DIST: z.string().default('../client'),
    PUBLIC_DIR: z.string().default('dist/public'),
    UPLOAD_DIR: z.string().default('dist/upload'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid env:', parsed.error.issues);
    process.exit(1);
}

export const config = {
    ...parsed.data,
    CLIENT_DIST: resolve(projectRoot, parsed.data.CLIENT_DIST),
    PUBLIC_DIR: resolve(projectRoot, parsed.data.PUBLIC_DIR),
    UPLOAD_DIR: resolve(projectRoot, parsed.data.UPLOAD_DIR),
};

export type Config = typeof config;