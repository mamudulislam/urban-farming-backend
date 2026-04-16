class BenchmarkCollector {
  constructor(maxRecords = 1000) {
    this.records = [];
    this.maxRecords = maxRecords;
    this.startTime = Date.now();
  }

  record(method, path, statusCode, duration, timestamp = new Date()) {
    const record = {
      method,
      path: this.normalizePath(path),
      statusCode,
      duration,
      timestamp: timestamp.toISOString(),
    };

    this.records.push(record);

    if (this.records.length > this.maxRecords) {
      this.records.shift();
    }

    return record;
  }

  normalizePath(path) {
    return path
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
      .replace(/\/\d+/g, '/:id');
  }

  getStats() {
    const now = Date.now();
    const uptime = now - this.startTime;

    if (this.records.length === 0) {
      return {
        uptime,
        totalRequests: 0,
        avgResponseTime: 0,
        minResponseTime: 0,
        maxResponseTime: 0,
        requestsPerSecond: 0,
        byEndpoint: {},
        byMethod: {},
        byStatusCode: {},
        p50: 0,
        p95: 0,
        p99: 0,
      };
    }

    const durations = this.records.map(r => r.duration);
    const sortedDurations = [...durations].sort((a, b) => a - b);

    const byEndpoint = {};
    const byMethod = {};
    const byStatusCode = {};

    this.records.forEach(record => {
      byEndpoint[record.path] = byEndpoint[record.path] || { count: 0, totalDuration: 0, avgDuration: 0 };
      byEndpoint[record.path].count++;
      byEndpoint[record.path].totalDuration += record.duration;
      byEndpoint[record.path].avgDuration = Math.round(byEndpoint[record.path].totalDuration / byEndpoint[record.path].count);

      byMethod[record.method] = byMethod[record.method] || { count: 0, totalDuration: 0, avgDuration: 0 };
      byMethod[record.method].count++;
      byMethod[record.method].totalDuration += record.duration;
      byMethod[record.method].avgDuration = Math.round(byMethod[record.method].totalDuration / byMethod[record.method].count);

      byStatusCode[record.statusCode] = byStatusCode[record.statusCode] || { count: 0 };
      byStatusCode[record.statusCode].count++;
    });

    const p50 = sortedDurations[Math.floor(sortedDurations.length * 0.5)];
    const p95 = sortedDurations[Math.floor(sortedDurations.length * 0.95)];
    const p99 = sortedDurations[Math.floor(sortedDurations.length * 0.99)];

    return {
      uptime,
      totalRequests: this.records.length,
      avgResponseTime: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length),
      minResponseTime: Math.min(...durations),
      maxResponseTime: Math.max(...durations),
      requestsPerSecond: parseFloat((this.records.length / (uptime / 1000)).toFixed(2)),
      byEndpoint,
      byMethod,
      byStatusCode,
      p50,
      p95,
      p99,
    };
  }

  getReport() {
    const stats = this.getStats();
    const divider = '='.repeat(60);

    let report = `
${divider}
                   API BENCHMARK REPORT
${divider}

UPTIME & VOLUME
  Server Uptime:    ${this.formatDuration(stats.uptime)}
  Total Requests:  ${stats.totalRequests}
  Requests/sec:    ${stats.requestsPerSecond}

RESPONSE TIMES
  Average:         ${stats.avgResponseTime}ms
  Minimum:         ${stats.minResponseTime}ms
  Maximum:         ${stats.maxResponseTime}ms
  P50 (Median):     ${stats.p50}ms
  P95:             ${stats.p95}ms
  P99:             ${stats.p99}ms

BY HTTP METHOD
`;

    for (const [method, data] of Object.entries(stats.byMethod)) {
      report += `  ${method.padEnd(8)} ${data.count.toString().padStart(6)} requests  avg: ${data.avgDuration}ms\n`;
    }

    report += `\nBY STATUS CODE\n`;
    for (const [code, data] of Object.entries(stats.byStatusCode)) {
      const category = this.getStatusCategory(parseInt(code));
      report += `  ${code} (${category.padEnd(7)})  ${data.count.toString().padStart(6)} responses\n`;
    }

    report += `\nTOP ENDPOINTS (by avg response time)\n`;
    const sortedEndpoints = Object.entries(stats.byEndpoint)
      .sort((a, b) => b[1].avgDuration - a[1].avgDuration)
      .slice(0, 10);

    for (const [path, data] of sortedEndpoints) {
      report += `  ${data.avgDuration.toString().padStart(5)}ms  ${data.count.toString().padStart(5)} req  ${path}\n`;
    }

    report += `\n${divider}\n`;

    return report;
  }

  formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  }

  getStatusCategory(code) {
    if (code >= 200 && code < 300) return 'Success';
    if (code >= 300 && code < 400) return 'Redirect';
    if (code >= 400 && code < 500) return 'ClientErr';
    return 'ServerErr';
  }

  clear() {
    this.records = [];
    this.startTime = Date.now();
  }

  getRecentRecords(limit = 100) {
    return this.records.slice(-limit);
  }
}

const benchmarkCollector = new BenchmarkCollector();

module.exports = benchmarkCollector;
