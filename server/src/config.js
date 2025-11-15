// server/src/config.js
import dotenv from 'dotenv';

dotenv.config();

const toBool = (v, d = false) => {
  if (v === undefined) return d;
  return String(v).toLowerCase() === 'true';
};

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',
  dryRun: toBool(process.env.DRY_RUN, true),
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/ai_agent',
  aws: {
    region: process.env.AWS_REGION || 'ap-south-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || undefined,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || undefined
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    temperature: parseFloat(process.env.GEMINI_TEMPERATURE || '0.0')
  },
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
};

export default config;
