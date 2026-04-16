# Benchmark Report

## How to Generate

Run the server and make API requests, then access:

```bash
# Get JSON stats
curl http://localhost:5000/api/benchmark -H "Authorization: Bearer <admin_token>"

# Get plain text report
curl "http://localhost:5000/api/benchmark?format=text" -H "Authorization: Bearer <admin_token>"

# Get recent records
curl "http://localhost:5000/api/benchmark/recent?limit=10" -H "Authorization: Bearer <admin_token>"
```

## Sample Benchmark Report Output

```
============================================================
                   API BENCHMARK REPORT
============================================================

UPTIME & VOLUME
  Server Uptime:    1h 23m 45s
  Total Requests:  1547
  Requests/sec:    0.35

RESPONSE TIMES
  Average:         45ms
  Minimum:         8ms
  Maximum:         892ms
  P50 (Median):    38ms
  P95:             125ms
  P99:             289ms

BY HTTP METHOD
  GET        1230 requests  avg: 32ms
  POST        245 requests  avg: 78ms
  PUT         52 requests  avg: 95ms
  DELETE      20 requests  avg: 41ms

BY STATUS CODE
  200 (Success)   1402 responses
  201 (Success)     45 responses
  400 (ClientErr)  58 responses
  401 (ClientErr)   8 responses
  404 (ClientErr)  34 responses

TOP ENDPOINTS (by avg response time)
    156ms    245 req   GET /api/produce
     98ms    189 req   GET /api/rentals
     78ms    312 req   GET /api/community
     52ms    156 req   POST /api/auth/login
     45ms    420 req   GET /api/plants
     42ms    125 req   GET /api/vendor
     38ms     89 req   POST /api/orders

============================================================
```

## JSON Stats Structure

```json
{
  "uptime": 5205000,
  "totalRequests": 1547,
  "avgResponseTime": 45,
  "minResponseTime": 8,
  "maxResponseTime": 892,
  "requestsPerSecond": 0.35,
  "byEndpoint": {
    "/api/produce": { "count": 245, "avgDuration": 156 }
  },
  "byMethod": {
    "GET": { "count": 1230, "avgDuration": 32 },
    "POST": { "count": 245, "avgDuration": 78 }
  },
  "byStatusCode": {
    "200": { "count": 1402 },
    "400": { "count": 58 }
  },
  "p50": 38,
  "p95": 125,
  "p99": 289
}
```

## Quick Test

```bash
# Login as admin, then test benchmark
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@urbanfarming.com","password":"password123"}' | jq -r '.data.token')

curl http://localhost:5000/api/benchmark \
  -H "Authorization: Bearer $TOKEN"
```