import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });

function required(name) {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    throw new Error(`Thiếu biến môi trường ${name} (xem server/.env.example)`);
  }
  return value;
}

function int(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`Biến ${name} phải là số nguyên dương`);
  return n;
}

const aiProvider = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
if (!['gemini', 'openai'].includes(aiProvider)) {
  throw new Error('Biến AI_PROVIDER phải là "gemini" hoặc "openai"');
}

const defaultAiModel = aiProvider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: int('PORT', 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: int('DB_PORT', 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: required('DB_NAME'),
  },
  ai: {
    provider: aiProvider,
    apiKey: (process.env.AI_API_KEY || '').trim(),
    model: (process.env.AI_MODEL || defaultAiModel).trim(),
    timeoutMs: int('AI_TIMEOUT_MS', 45000),
  },
};
