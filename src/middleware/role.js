const { apiError } = require("./response");

module.exports = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return apiError(res, "Authentication required", 401);
    }
    if (!roles.includes(req.user.role)) {
      return apiError(res, "Forbidden - Insufficient permissions", 403);
    }
    next();
  };
};