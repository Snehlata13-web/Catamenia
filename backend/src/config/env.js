import { z } from 'zod';

const optionalString = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const flag = z
  .enum(['true', 'false', ''])
  .optional()
  .transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  // New AWS accounts made from India are placed in Sydney; Lambda sets AWS_REGION itself.
  AWS_REGION: z.string().default('ap-southeast-2'),

  TABLE_NAME: z.string().default('catamenia'),
  // Local DynamoDB (dynalite) started by `npm run dev`; unset on AWS.
  DYNAMODB_ENDPOINT: optionalString,

  COGNITO_USER_POOL_ID: z.string().min(1),
  COGNITO_CLIENT_ID: z.string().min(1),
  // Local Cognito (cognito-local) started by `npm run dev`; unset on AWS.
  COGNITO_ENDPOINT: optionalString,

  // Bedrock needs AWS credentials, so locally the app uses rule-based coaching unless this is turned on.
  AI_ENABLED: flag,
  AI_PROVIDER: z.enum(['bedrock', 'gemini']).default('bedrock'),
  GEMINI_API_KEY: optionalString,
  GEMINI_MODEL_ID: z.string().default('gemini-3.5-flash-lite'),
  // Tried when the main Gemini model fails or runs out of quota; set to an empty value to disable.
  GEMINI_FALLBACK_MODEL_ID: z.string().default('gemini-3.1-flash-lite'),
  BEDROCK_REGION: optionalString,
  // Cross-region inference profiles; `apac.` serves Sydney and Mumbai, `us.` serves US regions.
  BEDROCK_MODEL_ID: z.string().default('apac.amazon.nova-pro-v1:0'),
  // Tried when the main model fails or is throttled; set to an empty value to disable.
  BEDROCK_FALLBACK_MODEL_ID: z.string().default('apac.amazon.nova-lite-v1:0'),
  // Reads menu photos when Textract is unavailable (the AWS Free plan does not include Textract).
  BEDROCK_VISION_MODEL_ID: z.string().default('apac.amazon.nova-lite-v1:0'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),

  // S3 bucket for menu photos; menu scanning is off when unset (e.g. locally).
  MENU_SCAN_BUCKET: optionalString,

  CORS_ORIGIN: z.string().default('*'),
  PLAN_GENERATIONS_PER_DAY: z.coerce.number().int().positive().default(10),
});

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${issues.join('\n')}`);
  }
  const config = parsed.data;
  if (config.NODE_ENV === 'production' && (config.DYNAMODB_ENDPOINT || config.COGNITO_ENDPOINT)) {
    throw new Error('Local DynamoDB / Cognito endpoints are only allowed outside production');
  }
  return {
    ...config,
    BEDROCK_REGION: config.BEDROCK_REGION ?? config.AWS_REGION,
    COGNITO_ISSUER: config.COGNITO_ENDPOINT
      ? `${config.COGNITO_ENDPOINT.replace(/\/+$/, '')}/${config.COGNITO_USER_POOL_ID}`
      : `https://cognito-idp.${config.AWS_REGION}.amazonaws.com/${config.COGNITO_USER_POOL_ID}`,
  };
}

export const env = loadEnv();
