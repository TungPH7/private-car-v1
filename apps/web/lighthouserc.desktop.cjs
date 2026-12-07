// Lighthouse CI, desktop preset, of `perf:lighthouse` (PCAR-32): the desktop preset of Lighthouse and the desktop
// thresholds of AC39 of PCAR-8. How it measures: scripts/perf/lighthouse-config.cjs.
const { lighthouseConfig } = require('./scripts/perf/lighthouse-config.cjs');

module.exports = lighthouseConfig({
  name: 'desktop',
  settings: { preset: 'desktop' },
  performance: 1,
  metrics: {
    'first-contentful-paint': 200,
    'largest-contentful-paint': 500,
    'total-blocking-time': 10,
    'cumulative-layout-shift': 0.001,
    'speed-index': 400,
  },
});
