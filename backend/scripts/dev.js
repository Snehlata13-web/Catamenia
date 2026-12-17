// Runs the API against local stand-ins for AWS, so the app works without an AWS account:
// dynalite (DynamoDB) and cognito-local (Cognito). Data stays in backend/.local between runs.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CognitoIdentityProviderClient,
  CreateUserPoolClientCommand,
  CreateUserPoolCommand,
  DescribeUserPoolCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import dynalite from 'dynalite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL_DIR = path.join(ROOT, '.local');
const POOL_FILE = path.join(LOCAL_DIR, 'cognito-pool.json');
const DYNAMODB_PORT = Number(process.env.LOCAL_DYNAMODB_PORT ?? 8000);
const COGNITO_PORT = Number(process.env.LOCAL_COGNITO_PORT ?? 9229);
const COGNITO_ENDPOINT = `http://127.0.0.1:${COGNITO_PORT}`;

async function startDynamo() {
  const server = dynalite({ path: path.join(LOCAL_DIR, 'dynamodb'), createTableMs: 0, deleteTableMs: 0, updateTableMs: 0 });
  await new Promise((resolve, reject) => server.listen(DYNAMODB_PORT, '127.0.0.1', (error) => (error ? reject(error) : resolve())));
  return server;
}

/** cognito-local prints confirmation codes instead of emailing them; show just the code. */
function relayConfirmationCodes(stream) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      const destination = line.match(/Destination:\s*(\S+)/);
      const code = line.match(/Code:\s*(\d{4,8})/);
      if (destination) console.log(`\n✉️  Confirmation email for ${destination[1]}`);
      if (code) console.log(`   Code: ${code[1]}\n`);
    }
  });
}

async function startCognito() {
  const workDir = path.join(LOCAL_DIR, 'cognito');
  await mkdir(path.join(workDir, '.cognito'), { recursive: true });
  // Listen on every interface so a phone on the same Wi-Fi can sign in, but keep the token issuer on
  // 127.0.0.1, which is where the API checks it.
  await writeFile(path.join(workDir, '.cognito', 'config.json'), JSON.stringify({ TokenConfig: { IssuerDomain: COGNITO_ENDPOINT } }, null, 2));
  const child = spawn(process.execPath, [path.join(ROOT, 'node_modules/cognito-local/lib/bin/start.js')], {
    cwd: workDir,
    env: { ...process.env, PORT: String(COGNITO_PORT), HOST: '0.0.0.0', NODE_NO_WARNINGS: '1' },
  });
  relayConfirmationCodes(child.stdout);
  relayConfirmationCodes(child.stderr);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      await fetch(`${COGNITO_ENDPOINT}/health`);
      return child;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error('cognito-local did not start');
}

/** The same pool settings as the SAM template: email sign-in, email codes, 8+ character passwords. */
async function ensureUserPool() {
  const cognito = new CognitoIdentityProviderClient({ region: 'local', endpoint: COGNITO_ENDPOINT, credentials: { accessKeyId: 'local', secretAccessKey: 'local' } });
  if (existsSync(POOL_FILE)) {
    const saved = JSON.parse(await readFile(POOL_FILE, 'utf8'));
    try {
      await cognito.send(new DescribeUserPoolCommand({ UserPoolId: saved.userPoolId }));
      return saved;
    } catch {
      // The emulator data was cleared; make a new pool below.
    }
  }
  const { UserPool } = await cognito.send(
    new CreateUserPoolCommand({
      PoolName: 'catamenia-local',
      UsernameAttributes: ['email'],
      AutoVerifiedAttributes: ['email'],
      Policies: { PasswordPolicy: { MinimumLength: 8, RequireLowercase: false, RequireUppercase: false, RequireNumbers: false, RequireSymbols: false } },
    }),
  );
  const { UserPoolClient } = await cognito.send(
    new CreateUserPoolClientCommand({ UserPoolId: UserPool.Id, ClientName: 'catamenia-app', ExplicitAuthFlows: ['ALLOW_USER_PASSWORD_AUTH', 'ALLOW_REFRESH_TOKEN_AUTH'] }),
  );
  const pool = { userPoolId: UserPool.Id, clientId: UserPoolClient.ClientId };
  await writeFile(POOL_FILE, JSON.stringify(pool, null, 2));
  return pool;
}

await mkdir(LOCAL_DIR, { recursive: true });
const dynamo = await startDynamo();
const cognito = await startCognito();
const pool = await ensureUserPool();
console.log(`Local DynamoDB on :${DYNAMODB_PORT}, local Cognito on :${COGNITO_PORT} (pool ${pool.userPoolId})`);

const api = spawn(process.execPath, ['--watch', path.join(ROOT, 'src/server.js')], {
  cwd: ROOT,
  stdio: 'inherit',
  env: {
    ...process.env,
    DYNAMODB_ENDPOINT: `http://127.0.0.1:${DYNAMODB_PORT}`,
    COGNITO_ENDPOINT,
    COGNITO_USER_POOL_ID: pool.userPoolId,
    COGNITO_CLIENT_ID: pool.clientId,
  },
});

function stop() {
  api.kill();
  cognito.kill();
  dynamo.close(() => process.exit(0));
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
api.on('exit', (code) => {
  if (code !== null && code !== 0) stop();
});
