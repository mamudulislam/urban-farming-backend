const benchmarkCollector = require("../utils/benchmark");

const timingMiddleware = (req, res, next) => {
  const startTime = process.hrtime.bigint();

  const getDuration = () => {
    const endTime = process.hrtime.bigint();
    return Number(endTime - startTime) / 1e6;
  };

  const originalSend = res.send;
  res.send = function (body) {
    res.locals.responseTime = getDuration();
    benchmarkCollector.record(
      req.method,
      req.originalUrl || req.url,
      res.statusCode,
      Math.round(res.locals.responseTime)
    );
    return originalSend.call(this, body);
  };

  res.on('finish', () => {
    if (!res.locals.responseTime) {
      res.locals.responseTime = getDuration();
    }
  });

  next();
};

const skipPaths = ['/health', '/api-docs', '/favicon.ico'];
const shouldSkip = (path) => skipPaths.some(p => path.startsWith(p));

const conditionalTimingMiddleware = (req, res, next) => {
  if (shouldSkip(req.path)) {
    return next();
  }
  timingMiddleware(req, res, next);
};

module.exports = { timingMiddleware, conditionalTimingMiddleware };
