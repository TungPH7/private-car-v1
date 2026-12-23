// Lighthouse CI, mobile preset, of `perf:lighthouse` (PCAR-32): the default settings of Lighthouse, a Moto G Power on
// slow 4G, and the mobile thresholds of AC39 of PCAR-8. The thresholds before 2026-12-23 only warn (PCAR-136). How it
// measures: scripts/perf/lighthouse-config.cjs.
const { lighthouseConfig } = require('./scripts/perf/lighthouse-config.cjs');

module.exports = lighthouseConfig({
  name: 'mobile',
  settings: {},
  performance: 0.85,
  metrics: {
    'first-contentful-paint': 1100,
    'largest-contentful-paint': 2000,
    'total-blocking-time': 300,
    'cumulative-layout-shift': 0,
    'speed-index': 1100,
  },
  warnings: { performance: 0.9, metrics: { 'first-contentful-paint': 900 } },
});
