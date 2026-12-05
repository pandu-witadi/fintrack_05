import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export interface JwtPayload {
    id: string;
    email: string;
    role: string;
}

const JWT_SECRET = config.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = config.JWT_EXPIRES_IN || '3d';

export const signToken = (payload: JwtPayload): string => {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

export const verifyToken = (token: string): JwtPayload | null => {
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
        return decoded;
    } catch (error) {
        return null;
    }
};