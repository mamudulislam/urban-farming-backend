const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");
const rateLimit = require("express-rate-limit");

const { conditionalTimingMiddleware } = require("./middleware/timing");
const requestIdMiddleware = require("./middleware/requestId");
const benchmarkCollector = require("./utils/benchmark");
const { apiResponse, apiError } = require("./middleware/response");
const authMiddleware = require("./middleware/auth");
const roleMiddleware = require("./middleware/role");

const authRoutes = require("./routes/auth.routes");
const vendorRoutes = require("./routes/vendor.routes");
const produceRoutes = require("./routes/produce.routes");
const rentalRoutes = require("./routes/rental.routes");
const orderRoutes = require("./routes/order.routes");
const communityRoutes = require("./routes/community.routes");
const plantRoutes = require("./routes/plant.routes");
const certificationRoutes = require("./routes/certification.routes");

const app = express();

const globalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests, please try again later." },
});

const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  message: { success: false, message: "Too many attempts from this IP, please try again after 15 minutes." },
});

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",")
  : ["http://localhost:3000"];

app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production" && !req.secure && req.headers["x-forwarded-proto"] !== "https") {
    return res.redirect(301, `https://${req.headers.host}${req.url}`);
  }
  next();
});

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  hsts: process.env.NODE_ENV === "production" ? { maxAge: 31536000, includeSubDomains: true } : false,
  crossOriginEmbedderPolicy: false,
  xContentTypeOptions: true,
  xFrameOptions: "DENY",
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
}));

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "tiny"));
app.use(requestIdMiddleware);
app.use(globalLimiter);
app.use(conditionalTimingMiddleware);

app.get("/", (req, res) => {
  res.redirect("/api-docs");
});

app.use("/api/auth", authRoutes);
app.use("/api/vendor", vendorRoutes);
app.use("/api/produce", produceRoutes);
app.use("/api/rentals", rentalRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/community", communityRoutes);
app.use("/api/plants", plantRoutes);
app.use("/api/certifications", certificationRoutes);

if (process.env.NODE_ENV !== "production") {
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    apiUrl: "",
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: "list",
    },
  }));
}

const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== "ADMIN") {
    return apiError(res, "Forbidden - Admin access required", 403);
  }
  next();
};

const JWT_ALGORITHM = "HS256";
const JWT_ISSUER = "urban-farming-platform";
const JWT_AUDIENCE = "urban-farming-api";

const adminAuthMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return apiError(res, "No token provided", 401);
  }
  try {
    const jwt = require("jsonwebtoken");
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    });
    if (decoded.role !== "ADMIN") {
      return apiError(res, "Forbidden - Admin access required", 403);
    }
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return apiError(res, "Token expired", 401);
    }
    return apiError(res, "Invalid token", 401);
  }
};

const benchmarkLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many benchmark requests, please try again later." },
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/benchmark", benchmarkLimiter, adminAuthMiddleware, (req, res) => {
  const format = req.query.format;

  if (format === 'json') {
    return apiResponse(res, benchmarkCollector.getStats());
  }

  return res.type('text/plain').send(benchmarkCollector.getReport());
});

app.get("/api/benchmark/recent", benchmarkLimiter, adminAuthMiddleware, (req, res) => {
  const maxLimit = 100;
  const limit = Math.min(maxLimit, Math.max(1, parseInt(req.query.limit) || 50));
  const records = benchmarkCollector.getRecentRecords(limit);
  return apiResponse(res, { records, count: records.length });
});

app.delete("/api/benchmark", benchmarkLimiter, adminAuthMiddleware, (req, res) => {
  benchmarkCollector.clear();
  return apiResponse(res, null, "Benchmark data cleared");
});

app.use((err, req, res, next) => {
  console.error("Server error:", err.stack);
  const statusCode = err.statusCode || err.status || 500;
  const message = statusCode >= 500 ? "An internal error occurred" : (err.message || "Error");
  return apiError(res, message, statusCode);
});

app.use((req, res) => {
  return apiError(res, "Route not found", 404);
});

module.exports = app;