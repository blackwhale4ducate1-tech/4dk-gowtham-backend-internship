import Joi from 'joi';
import ApiResponse from '../utils/apiResponse.js';

/**
 * Reusable schema validation middleware using Joi
 * @param {object} schema Joi validation schema object containing keys for body, query, or params
 */
export const validate = (schema) => (req, res, next) => {
  const validKeys = ['body', 'query', 'params'];
  const objectToValidate = {};

  validKeys.forEach((key) => {
    if (schema[key]) {
      objectToValidate[key] = req[key];
    }
  });

  const { value, error } = Joi.compile(schema)
    .prefs({ errors: { label: 'key' }, abortEarly: false, stripUnknown: true })
    .validate(objectToValidate);

  if (error) {
    const errorDetails = error.details.map((detail) => ({
      field: detail.path.slice(1).join('.'), // removes "body." / "query." prefix
      message: detail.message,
    }));
    return ApiResponse.error(res, 'Validation failed', 400, errorDetails);
  }

  // Assign validated and stripped variables back to the request object
  Object.keys(value).forEach((key) => {
    req[key] = value[key];
  });

  return next();
};

export default validate;
