import serverlessExpress from '@codegenie/serverless-express';
import { createApp } from '../app.js';

/** API Gateway (HTTP API) entry point: the same Express app that runs locally. */
export const handler = serverlessExpress({ app: createApp() });
