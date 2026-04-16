const jwt = require("jsonwebtoken");
const { apiError } = require("./response");

const JWT_ALGORITHM = "HS256";
const JWT_ISSUER = "urban-farming-platform";
const JWT_AUDIENCE = "urban-farming-api";

module.exports = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return apiError(res, "No token provided", 401);
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    });
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return apiError(res, "Token expired", 401);
    }
    if (err.name === "JsonWebTokenError") {
      return apiError(res, "Invalid token", 401);
    }
    return apiError(res, "Invalid token", 401);
  }
};