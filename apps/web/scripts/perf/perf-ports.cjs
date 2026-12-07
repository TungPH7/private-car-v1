// The ports of the perf server of `perf:lighthouse` (PCAR-32): the standalone web and the stub api it reads. They sit
// next to those of the stub site of the E2E (3060, 3061), and move with AO_PORT_OFFSET as every port of a lane does, so
// two runs on one machine never meet.
const OFFSET = Number(process.env.AO_PORT_OFFSET ?? 0) || 0;

const PERF_WEB_PORT = 3070 + OFFSET;
const PERF_API_PORT = 3071 + OFFSET;

module.exports = {
  PERF_WEB_PORT,
  PERF_API_PORT,
  PERF_WEB_URL: `http://localhost:${PERF_WEB_PORT}`,
  PERF_API_URL: `http://localhost:${PERF_API_PORT}`,
};
