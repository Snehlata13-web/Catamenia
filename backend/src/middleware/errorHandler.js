import { HttpError } from '../utils/httpError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { message: `Route ${req.method} ${req.path} not found` } });
}

export function errorHandler(error, _req, res, _next) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: { message: error.message, details: error.details } });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'Request body is not valid JSON' } });
  }
  // A conditional DynamoDB write lost a race, e.g. a task ticked while the plan was being refreshed.
  if (error.name === 'ConditionalCheckFailedException') {
    return res.status(409).json({ error: { message: 'This just changed. Please try again.' } });
  }
  console.error(error);
  return res.status(500).json({ error: { message: 'Something went wrong. Please try again.' } });
}
