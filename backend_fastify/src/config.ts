import 'dotenv/config';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const baseDir = dirname(__dirname);

export const config = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: process.env.PORT || '3000',
    HOST: process.env.HOST || 'localhost',
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/fintrack_05',
    JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '3d',
    SERVE_CLIENT: process.env.SERVE_CLIENT === 'true',
    CLIENT_DIST: join(baseDir, process.env.CLIENT_DIST || '../frontend/dist'),
    UPLOAD_DIR: join(baseDir, process.env.UPLOAD_DIR || '../uploads'),
};