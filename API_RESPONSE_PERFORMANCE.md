# API Response Control & Performance Strategy

## API Response Structure

All API responses follow a consistent JSON format:

```json
{
  "success": true,
  "data": { ... },
  "message": "Success message",
  "timestamp": "2026-04-16T12:00:00.000Z",
  "requestId": "uuid"
}
```

Error responses:

```json
{
  "success": false,
  "error": "Error message",
  "statusCode": 400,
  "timestamp": "2026-04-16T12:00:00.000Z",
  "requestId": "uuid"
}
```

### Implemented Features:

1. **Consistent JSON Response Structure** - All routes use `apiResponse()` and `apiError()` middleware from `src/middleware/response.js`

2. **Pagination** - Implemented in `src/utils/pagination.js` with support for `page`, `limit` query parameters

3. **Error Handling** - HTTP status codes: 200, 201, 400, 401, 403, 404, 429, 500

4. **Rate Limiting** - Sensitive routes (login/register) limited to 5 requests per 15 minutes, general routes limited to 100 requests per minute

5. **Request ID Tracking** - Each request receives unique ID for debugging

## Performance Strategy

### 1. Database Optimization
- Prisma indexes on frequently queried fields (userId, vendorId, status, etc.)
- Pagination to limit result sets
- Lazy loading with Prisma

### 2. API Performance
- Benchmark middleware in `src/middleware/timing.js` records response times
- Benchmark collector in `src/utils/benchmark.js` aggregates stats
- Endpoint available at `GET /api/benchmark` (admin only)

### 3. Caching Strategy
- No heavy in-memory caching (serverless-friendly)
- Database indexes for query optimization

### 4. Monitoring
- `GET /api/benchmark` - Returns JSON stats with:
  - Total requests
  - Average/min/max response times
  - P50, P95, P99 percentiles
  - Requests per second
  - Breakdown by endpoint, method, status code

- `GET /api/benchmark/recent?limit=50` - Recent request records
- `GET /api/benchmark?format=text` - Plain text report
- `DELETE /api/benchmark` - Clear benchmark data

### 5. Security
- Helmet.js for security headers
- CORS configuration
- xss sanitization
- JWT tokens with expiration
- Rate limiting on sensitive endpoints