import { createServer } from 'node:http';
import dynalite from 'dynalite';
import { exportJWK, generateKeyPair } from 'jose';

// Each test file gets its own in-memory DynamoDB and a stand-in for the Cognito user pool's JWKS endpoint.
const dynamo = dynalite({ createTableMs: 0, deleteTableMs: 0 });
await new Promise((resolve) => dynamo.listen(0, '127.0.0.1', resolve));

const POOL_ID = 'local_testpool';
const keys = await generateKeyPair('RS256');
const jwks = { keys: [{ ...(await exportJWK(keys.publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' }] };
const cognito = createServer((req, res) => {
  if (req.url !== `/${POOL_ID}/.well-known/jwks.json`) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(jwks));
});
await new Promise((resolve) => cognito.listen(0, '127.0.0.1', resolve));

globalThis.testSigningKey = keys.privateKey;

process.env.NODE_ENV = 'test';
process.env.AWS_REGION = 'ap-southeast-2';
process.env.TABLE_NAME = 'catamenia-test';
process.env.DYNAMODB_ENDPOINT = `http://127.0.0.1:${dynamo.address().port}`;
process.env.COGNITO_ENDPOINT = `http://127.0.0.1:${cognito.address().port}`;
process.env.COGNITO_USER_POOL_ID = POOL_ID;
process.env.COGNITO_CLIENT_ID = 'test-client';
process.env.AI_ENABLED = 'false';
process.env.MENU_SCAN_BUCKET = '';
