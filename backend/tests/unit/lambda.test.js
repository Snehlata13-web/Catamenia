import { describe, expect, it } from 'vitest';
import { handler } from '../../src/lambda/api.js';

const httpApiEvent = (path) => ({
  version: '2.0',
  routeKey: 'ANY /{proxy+}',
  rawPath: path,
  rawQueryString: '',
  headers: { host: 'abc.execute-api.ap-southeast-2.amazonaws.com' },
  requestContext: {
    http: { method: 'GET', path, protocol: 'HTTP/1.1', sourceIp: '1.2.3.4', userAgent: 'vitest' },
    requestId: 'req-1',
    routeKey: 'ANY /{proxy+}',
    stage: '$default',
  },
  isBase64Encoded: false,
});

describe('Lambda entry point (API Gateway HTTP API)', () => {
  it('serves the Express app', async () => {
    const response = await handler(httpApiEvent('/health'), { callbackWaitsForEmptyEventLoop: true });
    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ status: 'ok' });

    const options = await handler(httpApiEvent('/api/meta/options'), {});
    expect(JSON.parse(options.body).diets).toEqual(['veg', 'eggetarian', 'nonveg']);
  });
});
