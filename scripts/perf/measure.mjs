// Mide el tiempo de frame de UN juego y UNA skin en un móvil emulado con CPU lenta.
// Uso: node scripts/perf/measure.mjs --game frogger --skin neon [--url http://localhost:3000]
// Requiere un servidor de producción levantado (npm run build && npm run start).
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";

const DEFAULTS = {
  url: "http://localhost:3000",
  skin: "-",
  warmupMs: 2000,
  sampleMs: 10000,
  cpuRate: 4,
};

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const i = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, i)];
}

const round = (n) => Math.round(n * 10) / 10;

/** Mide una combinación y devuelve el JSON del modelo de datos del SPEC 12. */
export async function measure(opts) {
  const defined = Object.fromEntries(Object.entries(opts).filter(([, v]) => v !== undefined));
  const { game, skin, url, warmupMs, sampleMs, cpuRate, control } = { ...DEFAULTS, ...defined };
  if (!game) throw new Error("Falta --game");

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });

    await page.goto(`${url}/games/${game}/play`, { waitUntil: "load" });
    await page.waitForSelector(".crt-screen canvas", { timeout: 20000 });

    if (skin !== "-") {
      await page.selectOption(".skin-select", skin);
    }

    await page.waitForTimeout(warmupMs);

    // Control: detiene los loops del juego (rAF pasa a ser un no-op para la página) y deja
    // la página viva, para medir el coste base de la página sin el juego.
    if (control) {
      await page.evaluate(() => {
        window.__rawRaf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = () => 0;
      });
      await page.waitForTimeout(500);
    }

    // Deltas entre frames de requestAnimationFrame durante la ventana de muestreo.
    const deltas = await page.evaluate(
      (ms) =>
        new Promise((resolve) => {
          const out = [];
          let last = performance.now();
          const end = last + ms;
          const raf = window.__rawRaf ?? requestAnimationFrame.bind(window);
          const tick = (now) => {
            out.push(now - last);
            last = now;
            if (now < end) raf(tick);
            else resolve(out);
          };
          raf(tick);
        }),
      sampleMs,
    );

    // Si apareció el modal de fin de partida, el loop del juego se detuvo antes de terminar.
    const finPartida = (await page.locator(".modal-bd").count()) > 0;

    const sorted = [...deltas].sort((a, b) => a - b);
    const total = deltas.reduce((a, b) => a + b, 0);
    return {
      game,
      skin: control ? "(control)" : skin,
      frames: deltas.length,
      fpsMedio: round((deltas.length / total) * 1000),
      p50: round(percentile(sorted, 50)),
      p95: round(percentile(sorted, 95)),
      p99: round(percentile(sorted, 99)),
      framesLargos: deltas.filter((d) => d > 33).length,
      finPartida,
    };
  } finally {
    await browser.close();
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) args[argv[i].slice(2)] = argv[++i];
  }
  return args;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = parseArgs(process.argv.slice(2));
  measure({
    game: a.game,
    skin: a.skin,
    url: a.url,
    sampleMs: a.seconds ? Number(a.seconds) * 1000 : undefined,
    cpuRate: a.cpu ? Number(a.cpu) : undefined,
    control: a.control === "1" ? true : undefined,
  })
    .then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
