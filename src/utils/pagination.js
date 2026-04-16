const { z } = require("zod");

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 10;

const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit) || DEFAULT_LIMIT));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

const paginationSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(MAX_LIMIT).optional(),
});

const validate = (schema) => (req, res, next) => {
  try {
    schema.parse(req.query);
    next();
  } catch (error) {
    return res.status(400).json({ success: false, message: "Invalid query parameters", errors: error.errors });
  }
};

const validateWithSchema = (schema) => (req, res, next) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error) {
    return res.status(400).json({ success: false, message: "Validation failed", errors: error.errors });
  }
};

module.exports = {
  parsePagination,
  paginationSchema,
  validate,
  validateWithSchema,
  MAX_LIMIT,
};