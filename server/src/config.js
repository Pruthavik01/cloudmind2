import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

/**
 * Application configuration
 * Centralized environment variable management with validation
 */
const config = {
  // Environment
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',

  // MongoDB
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/ai-agent',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    }
  },

  // Gemini AI
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    temperature: parseFloat(process.env.GEMINI_TEMPERATURE || '0.2'),
    maxOutputTokens: parseInt(process.env.GEMINI_MAX_TOKENS || '4096', 10)
  },

  // AWS
  aws: {
    region: process.env.AWS_REGION || 'ap-south-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  },

  // Application Settings
  dryRun: process.env.DRY_RUN !== 'false', // Default true for safety
  
  // CORS
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true
  },

  // Socket.IO
  socketIO: {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
      credentials: true
    }
  },

  // JWT (for future authentication)
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  }
};

/**
 * Validate required environment variables
 */
export function validateConfig() {
  const required = [
    { key: 'MONGODB_URI', value: config.mongodb.uri },
    { key: 'GEMINI_API_KEY', value: config.gemini.apiKey }
  ];

  const missing = required
    .filter(({ value }) => !value || value === '')
    .map(({ key }) => key);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      'Please check your .env file.'
    );
  }

  // Warnings for optional but important configs
  if (!config.aws.accessKeyId || !config.aws.secretAccessKey) {
    console.warn(
      '⚠️  AWS credentials not configured. Only DRY_RUN mode will work.'
    );
  }

  if (config.dryRun) {
    console.log('ℹ️  Running in DRY_RUN mode - no actual AWS resources will be created');
  } else {
    console.warn(
      '⚠️  DRY_RUN is DISABLED - real AWS resources will be created!'
    );
  }
}

export default config;