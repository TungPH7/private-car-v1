// The images of the stub api (NFR8 of PCAR-52; plan, "Measuring speed and smoothness"): drawn with a canvas in the
// Chromium of Playwright, so Lighthouse measures the LCP of the route page and the tour page with an image as heavy as a
// photo, not a flat gradient, and no one's photo is used. Each image is a landscape made of a sky gradient, a sun, fractal ridges,
// water or sand, shapes in the foreground and the grain of a camera, all from a seeded random generator, then written
// as a JPEG of 2048 × 1365, the largest size the api keeps, at quality 0.82. The files are committed in fixtures/; the
// stub api serves them and CI never draws them.
//
// The photos of a driver (NFR3 of PCAR-154) are drawn in the same way, a landscape too, so that no face is in them, in
// the two sizes and about the weight the api keeps them in.
//
// Draw them again, after a change of this file: node scripts/perf/make-fixture-images.mjs [name...], every image by default
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The largest width the api keeps (API Contract "Ảnh"), with the 3:2 ratio of a camera. */
export const FIXTURE_WIDTH = 2048;
export const FIXTURE_HEIGHT = 1365;
export const FIXTURE_QUALITY = 0.82;

/** The two sizes of the photo of a driver (API Contract "Ảnh tài xế" of PCAR-154). */
export const DRIVER_LARGE = Object.freeze({ width: 840, height: 1050 });
export const DRIVER_SMALL = Object.freeze({ width: 216, height: 216 });

const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

/** A lagoon at noon, behind the photo of a driver. */
const DRIVER_PALETTE = {
  skyTop: '#6aa5cf',
  skyBottom: '#f0eadb',
  sun: '#fffbea',
  ridges: ['#a3b8ad', '#7b9a86', '#4d6e58'],
  ground: ['#5f9aa0', '#2b5257'],
  shapes: ['#b8452f', '#d8b26a', '#35513b', '#ebe2cd'],
};

/**
 * The images, each with its seed and its colours: the cover of the measured route, a coast road at dusk, the images of
 * its two stops, the cover of the measured tour, a river below green hills in the morning (NFR7 of PCAR-104), and the
 * photos of the two cars, a car park by the sea and a hill road, with no car in them (NFR1 of PCAR-154), and the photo of
 * a driver in its two sizes. An image has the size and the quality of a camera photo unless it says its own.
 */
export const FIXTURE_IMAGES = Object.freeze([
  {
    name: 'route-cover',
    seed: 20261217,
    palette: {
      skyTop: '#1d3b6e',
      skyBottom: '#f2a65a',
      sun: '#ffe2a8',
      ridges: ['#5a4b6e', '#3f3a5c', '#2b2d46'],
      ground: ['#2f6f8f', '#173f5c'],
      shapes: ['#2a3b2c', '#5c4632', '#d9c7a1', '#9a3b2f'],
    },
  },
  {
    name: 'stop-marble-mountains',
    seed: 1307,
    palette: {
      skyTop: '#6fa3d8',
      skyBottom: '#dbe9f3',
      sun: '#fff7e0',
      ridges: ['#a7b3a1', '#7d8d72', '#4f6247'],
      ground: ['#6b7d4e', '#3d4a2b'],
      shapes: ['#c9b48a', '#8c2f25', '#e6dfcf', '#2f3a26'],
    },
  },
  {
    name: 'stop-my-khe-beach',
    seed: 90417,
    palette: {
      skyTop: '#3f86c6',
      skyBottom: '#cfe7f5',
      sun: '#fffbe8',
      ridges: ['#7aa0b8', '#5d8399', '#46677a'],
      ground: ['#2b8fb3', '#e8d5a8'],
      shapes: ['#d9503f', '#f2c14e', '#ffffff', '#1f5f7a'],
    },
  },
  {
    name: 'tour-cover',
    seed: 1802,
    palette: {
      skyTop: '#5b8fb9',
      skyBottom: '#f6dcb8',
      sun: '#fff1cf',
      ridges: ['#8fa79a', '#5f7f68', '#36543f'],
      ground: ['#4f8a86', '#20484a'],
      shapes: ['#8f2f26', '#c58b3a', '#2f4a2c', '#e3d6b5'],
    },
  },
  {
    name: 'car-seat-4',
    seed: 154179,
    palette: {
      skyTop: '#7fb2dc',
      skyBottom: '#eaf3f8',
      sun: '#fffdf0',
      ridges: ['#a9bfc9', '#83a0a6', '#5c7d78'],
      ground: ['#9a9d9f', '#4e5358'],
      shapes: ['#f1f3f4', '#30363d', '#b5322b', '#7d8a4f'],
    },
  },
  {
    name: 'car-seat-7',
    seed: 154186,
    palette: {
      skyTop: '#4f7fae',
      skyBottom: '#f3e3cc',
      sun: '#fff4d6',
      ridges: ['#94a98f', '#66805f', '#3f5a40'],
      ground: ['#8b8378', '#46423d'],
      shapes: ['#dfe3e6', '#26323b', '#c9a24a', '#54713f'],
    },
  },
  {
    name: 'driver-large',
    seed: 188840,
    ...DRIVER_LARGE,
    quality: 0.76,
    palette: DRIVER_PALETTE,
  },
  {
    name: 'driver-small',
    seed: 188216,
    ...DRIVER_SMALL,
    quality: 0.88,
    palette: DRIVER_PALETTE,
  },
]);

/** The path of the fixture image `name`. */
export function fixturePath(name) {
  return join(FIXTURE_DIR, `${name}.jpg`);
}

/**
 * A seeded generator of numbers in [0, 1) (mulberry32): the same seed draws the same image. Self-contained, as the
 * page runs its source.
 */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draws one image on a canvas of the page and resolves with the data URL of its JPEG. Runs in the page, from its
 * source, with `makeRandom` the source of seededRandom(): it uses nothing of this module.
 */
function drawInPage(makeRandom, { seed, palette, width, height, quality }) {
  // The size in pixels of the cells of each layer of texture, and how strongly it shows.
  const TEXTURE_SCALES = [
    [3, 0.2],
    [8, 0.24],
    [21, 0.22],
    [55, 0.18],
  ];
  const random = makeRandom(seed);
  const between = (low, high) => low + (high - low) * random();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const horizon = Math.round(height * between(0.55, 0.65));

  // The sky, and the glow of the sun.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon);
  const sunX = between(0.2, 0.8) * width;
  const sunY = horizon * between(0.35, 0.7);
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, width * 0.35);
  glow.addColorStop(0, palette.sun);
  glow.addColorStop(0.08, palette.sun);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, horizon);

  // Soft clouds.
  for (let i = 0; i < 90; i += 1) {
    ctx.globalAlpha = between(0.04, 0.18);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(
      between(0, width),
      between(0, horizon * 0.6),
      between(40, 260),
      between(10, 50),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ridges by midpoint displacement, the farthest first.
  const ridge = (base, roughness) => {
    const points = 257;
    const heights = new Array(points).fill(0);
    heights[0] = between(-1, 1);
    heights[points - 1] = between(-1, 1);
    for (let step = points - 1, scale = 1; step > 1; step /= 2, scale *= roughness) {
      for (let i = step / 2; i < points; i += step) {
        heights[i] = (heights[i - step / 2] + heights[i + step / 2]) / 2 + between(-scale, scale);
      }
    }
    return heights.map((value, i) => [(i / (points - 1)) * width, base - value * height * 0.08]);
  };
  palette.ridges.forEach((colour, layer) => {
    const outline = ridge(horizon - height * (0.12 - layer * 0.04), 0.55);
    const fill = ctx.createLinearGradient(0, horizon - height * 0.3, 0, horizon);
    fill.addColorStop(0, colour);
    fill.addColorStop(1, palette.ridges[palette.ridges.length - 1]);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (const [x, y] of outline) ctx.lineTo(x, y);
    ctx.lineTo(width, horizon);
    ctx.closePath();
    ctx.fill();
  });

  // Water or ground, with the strokes of waves or grass.
  const ground = ctx.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, palette.ground[0]);
  ground.addColorStop(1, palette.ground[1]);
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, width, height - horizon);
  for (let i = 0; i < 2600; i += 1) {
    const y = between(horizon, height);
    const depth = (y - horizon) / (height - horizon);
    ctx.globalAlpha = between(0.05, 0.25);
    ctx.strokeStyle = random() < 0.5 ? '#ffffff' : '#000000';
    ctx.lineWidth = 1 + depth * 3;
    ctx.beginPath();
    const x = between(0, width);
    ctx.moveTo(x, y);
    ctx.lineTo(x + between(10, 40 + depth * 160), y + between(-2, 2));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Shapes in the foreground: houses, trees, boats.
  for (let i = 0; i < 70; i += 1) {
    const x = between(-50, width);
    const y = between(horizon - height * 0.05, height);
    const size = (12 + Math.max(0, (y - horizon) / (height - horizon)) * 140) * between(0.6, 1.4);
    const colour = palette.shapes[Math.floor(random() * palette.shapes.length)];
    const shade = ctx.createLinearGradient(x, y - size, x + size, y);
    shade.addColorStop(0, colour);
    shade.addColorStop(1, '#000000');
    ctx.fillStyle = shade;
    ctx.globalAlpha = between(0.75, 1);
    ctx.beginPath();
    const kind = random();
    if (kind < 0.4) {
      ctx.rect(x, y - size, size * between(0.8, 1.8), size);
      ctx.moveTo(x - size * 0.1, y - size);
      ctx.lineTo(x + size * 0.7, y - size * 1.6);
      ctx.lineTo(x + size * 1.9, y - size);
    } else if (kind < 0.75) {
      ctx.ellipse(x, y - size, size * 0.6, size * 0.9, 0, 0, Math.PI * 2);
      ctx.rect(x - size * 0.06, y - size * 0.4, size * 0.12, size * 0.4);
    } else {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + size, y + size * 0.4, x + size * 2, y);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Texture at several scales, as leaves, rock and ripples give a photo: random grey cells, smoothed as they are
  // scaled up, laid over the scene. Unlike the grain below, it stays when the browser gets a smaller copy.
  ctx.globalCompositeOperation = 'overlay';
  ctx.imageSmoothingEnabled = true;
  for (const [cell, alpha] of TEXTURE_SCALES) {
    const columns = Math.ceil(width / cell);
    const rows = Math.ceil(height / cell);
    const layer = document.createElement('canvas');
    layer.width = columns;
    layer.height = rows;
    const layerCtx = layer.getContext('2d');
    const cells = layerCtx.createImageData(columns, rows);
    for (let i = 0; i < cells.data.length; i += 4) {
      const grey = Math.round(random() * 255);
      cells.data[i] = grey;
      cells.data[i + 1] = grey;
      cells.data[i + 2] = grey;
      cells.data[i + 3] = 255;
    }
    layerCtx.putImageData(cells, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(layer, 0, 0, width, height);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // The grain of a camera, stronger in the shadows, and a soft vignette.
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const centreX = width / 2;
  const centreY = height / 2;
  const reach = Math.hypot(centreX, centreY);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const light = (data[i] + data[i + 1] + data[i + 2]) / 765;
      const grain = (random() - 0.5) * (10 + (1 - light) * 12);
      const vignette = 1 - 0.28 * (Math.hypot(x - centreX, y - centreY) / reach) ** 2;
      data[i] = (data[i] + grain) * vignette;
      data[i + 1] = (data[i + 1] + grain) * vignette;
      data[i + 2] = (data[i + 2] + grain) * vignette;
    }
  }
  ctx.putImageData(image, 0, 0);

  return canvas.toDataURL('image/jpeg', quality);
}

/** Draws the fixture images of these names, or every one, in the Chromium of Playwright and writes them to fixtures/. */
export async function makeFixtureImages({ names = [], log = console.log } = {}) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const fixture of FIXTURE_IMAGES) {
      if (names.length > 0 && !names.includes(fixture.name)) continue;
      const options = {
        seed: fixture.seed,
        palette: fixture.palette,
        width: fixture.width ?? FIXTURE_WIDTH,
        height: fixture.height ?? FIXTURE_HEIGHT,
        quality: fixture.quality ?? FIXTURE_QUALITY,
      };
      const dataUrl = await page.evaluate(
        `(${drawInPage.toString()})(${seededRandom.toString()}, ${JSON.stringify(options)})`,
      );
      const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
      writeFileSync(fixturePath(fixture.name), bytes);
      log(`make-fixture-images: ${fixture.name}.jpg, ${Math.round(bytes.length / 1024)} KB`);
    }
  } finally {
    await browser.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await makeFixtureImages({ names: process.argv.slice(2) });
}
