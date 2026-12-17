import { CreateTableCommand, DescribeTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { BatchGetCommand, BatchWriteCommand, DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { env } from '../config/env.js';

/**
 * Single-table design: every item of a user lives under `pk = USER#<id>`, so one query reads or deletes
 * all of it. Sort keys: PROFILE, PERIOD#<id>, LOG#<date>, MENU#<day>, PLAN#<date>. Shared food estimates
 * use `pk = FOOD#<name>`. Plan tasks are stored inside the plan item, so a plan is always written whole.
 */
export const TABLE_KEY_SCHEMA = {
  AttributeDefinitions: [
    { AttributeName: 'pk', AttributeType: 'S' },
    { AttributeName: 'sk', AttributeType: 'S' },
  ],
  KeySchema: [
    { AttributeName: 'pk', KeyType: 'HASH' },
    { AttributeName: 'sk', KeyType: 'RANGE' },
  ],
};

const BATCH_WRITE_LIMIT = 25;
const BATCH_GET_LIMIT = 100;

/** Local emulators accept any credentials; on AWS the SDK uses the Lambda role. */
export function awsClientConfig(endpoint, region = env.AWS_REGION) {
  return endpoint ? { region, endpoint, credentials: { accessKeyId: 'local', secretAccessKey: 'local' } } : { region };
}

let rawClient = null;
let documentClient = null;

function getRawClient() {
  rawClient ??= new DynamoDBClient(awsClientConfig(env.DYNAMODB_ENDPOINT));
  return rawClient;
}

export function getDb() {
  documentClient ??= DynamoDBDocumentClient.from(getRawClient(), { marshallOptions: { removeUndefinedValues: true } });
  return documentClient;
}

export const TABLE = () => env.TABLE_NAME;
export const userKey = (userId) => `USER#${userId}`;

/** On AWS the table comes from the SAM template; locally (and in tests) it is created on startup. */
export async function initDatabase() {
  if (!env.DYNAMODB_ENDPOINT) return;
  try {
    await getRawClient().send(new DescribeTableCommand({ TableName: TABLE() }));
  } catch (error) {
    if (error.name !== 'ResourceNotFoundException') throw error;
    await getRawClient().send(new CreateTableCommand({ TableName: TABLE(), BillingMode: 'PAY_PER_REQUEST', ...TABLE_KEY_SCHEMA }));
  }
}

export function closeDatabase() {
  rawClient?.destroy();
  rawClient = null;
  documentClient = null;
}

/** Items under one partition: all of them, those whose sort key starts with `prefix`, or those between `from` and `to`. */
export async function queryItems(pk, { prefix, from, to, projection, descending = false, limit } = {}) {
  const items = [];
  let ExclusiveStartKey;
  let range = '';
  let values = {};
  if (prefix !== undefined) [range, values] = [' AND begins_with(sk, :prefix)', { ':prefix': prefix }];
  else if (from !== undefined) [range, values] = [' AND sk BETWEEN :from AND :to', { ':from': from, ':to': to }];
  do {
    const page = await getDb().send(
      new QueryCommand({
        TableName: TABLE(),
        KeyConditionExpression: `pk = :pk${range}`,
        ExpressionAttributeValues: { ':pk': pk, ...values },
        ProjectionExpression: projection,
        ScanIndexForward: !descending,
        Limit: limit,
        ExclusiveStartKey,
      }),
    );
    items.push(...page.Items);
    ExclusiveStartKey = limit && items.length >= limit ? undefined : page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return limit ? items.slice(0, limit) : items;
}

function chunk(list, size) {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}

/** Writes or deletes many items, retrying whatever DynamoDB leaves unprocessed. */
export async function batchWrite(requests) {
  for (const part of chunk(requests, BATCH_WRITE_LIMIT)) {
    let pending = { [TABLE()]: part };
    while (pending && Object.keys(pending).length > 0) {
      const result = await getDb().send(new BatchWriteCommand({ RequestItems: pending }));
      pending = result.UnprocessedItems;
    }
  }
}

export async function batchGet(keys) {
  const items = [];
  for (const part of chunk(keys, BATCH_GET_LIMIT)) {
    let pending = { [TABLE()]: { Keys: part } };
    while (pending && Object.keys(pending).length > 0) {
      const result = await getDb().send(new BatchGetCommand({ RequestItems: pending }));
      items.push(...(result.Responses?.[TABLE()] ?? []));
      pending = result.UnprocessedKeys;
    }
  }
  return items;
}
