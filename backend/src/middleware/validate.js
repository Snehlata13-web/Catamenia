import { badRequest } from '../utils/httpError.js';

function formatIssues(error) {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}

/** Validates request parts with zod and stores the parsed values on `req.valid`. */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};
    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) return next(badRequest('Validation failed', formatIssues(result.error)));
      req.valid[part] = result.data;
    }
    next();
  };
}
