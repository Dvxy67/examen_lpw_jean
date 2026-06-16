/**
 * This function generates a middleware that validates the request body, query parameters and path parameters using the provided schema.
 *
 * @param {*} schema
 * @param {'body'|'query'|'params'} [source='body'] - The part of the request to validate.
 *
 * @returns {Function} A middleware function that validates the request body, query parameters and path parameters using the provided schema.
 */
export const validate = (schema, source = 'body') => (req, res, next) => {
  try {
    const payload = req[source];

    if (!payload) {
      return next();
    }

    const { data, error } = schema.safeParse(payload);

    if (error) {
      return next(error);
    }

    if (source === 'query') {
      // req.query is a getter-only property in Express 5, it can't be reassigned directly.
      Object.defineProperty(req, 'query', { value: data, configurable: true, enumerable: true, writable: true });
    } else {
      req[source] = data;
    }

    next();
  } catch (error) {
    next(error);
  }
}