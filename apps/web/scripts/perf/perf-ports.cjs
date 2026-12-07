// The ports and the address of the measurement server of `perf:lighthouse` (PCAR-32) and `perf:smoothness` (PCAR-33):
// the standalone web and the stub api it reads. They sit next to those of the stub site of the E2E (3060, 3061), clear of
// the web and the api of a lane (3000 and 3001 moved by AO_PORT_OFFSET), and move with AO_PORT_OFFSET as every port of a
// lane does, so two runs on one machine never meet. PERF_WEB_PORT and PERF_API_PORT come before the offset.
// Both servers listen on the loopback address only: the measured page is never open to the network.
// CommonJS, so the Lighthouse CI configs can read the URL when Lighthouse CI loads them.

/** The loopback address both servers listen on and the measured URLs use. */
const PERF_HOST = '127.0.0.1';
const BASE_WEB_PORT = 3070;
const BASE_API_PORT = 3071;

const offset = (env) => Number(env.AO_PORT_OFFSET) || 0;

/**
 * The ports of the web and of the stub api, from `env`.
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ web: number, api: number }}
 */
function measurePorts(env = process.env) {
  return {
    web: Number(env.PERF_WEB_PORT) || BASE_WEB_PORT + offset(env),
    api: Number(env.PERF_API_PORT) || BASE_API_PORT + offset(env),
  };
}

/** The origin of a server of the measurement on `port`. */
const originOf = (port) => `http://${PERF_HOST}:${port}`;

const { web, api } = measurePorts();

module.exports = {
  PERF_HOST,
  measurePorts,
  originOf,
  PERF_WEB_PORT: web,
  PERF_API_PORT: api,
  PERF_WEB_URL: originOf(web),
  PERF_API_URL: originOf(api),
};
