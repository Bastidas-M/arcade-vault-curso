// Recorre la matriz completa de juegos y skins y escribe references/performance/results.md.
// Uso: npm run perf [-- --fase base|despues] [--url http://localhost:3000] [--reps 3]
// Requiere un servidor de producción levantado (npm run build && npm run start).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { measure } from "./measure.mjs";

const SKINS = ["clasico", "neon", "retro"];
const MATRIX = [
  ...["rocas", "caida", "serpiente", "frogger"].flatMap((game) =>
    SKINS.map((skin) => ({ game, skin })),
  ),
  { game: "bloque-buster", skin: "-" },
  { game: "cruce-neon", skin: "-" },
];
const THRESHOLD_MS = 20;

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = resolve(root, "references", "performance", "results.md");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) args[argv[i].slice(2)] = argv[++i];
  }
  return args;
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Mide una combinación `reps` veces y devuelve la corrida con la mediana del p95. */
async function runCombo({ game, skin }, reps, url, control) {
  const runs = [];
  for (let i = 0; i < reps; i++) {
    try {
      runs.push(await measure({ game, skin, url, control }));
    } catch (e) {
      return { game, skin, error: e.message.split("\n")[0] };
    }
  }
  const mid = median(runs.map((r) => r.p95));
  const chosen = runs.find((r) => r.p95 === mid);
  return {
    ...chosen,
    p95Runs: runs.map((r) => r.p95),
    finPartida: runs.some((r) => r.finPartida),
  };
}

function renderTable(rows) {
  const head =
    "| Juego | Skin | p95 mediana (ms) | p95 (3 corridas) | p50 | p99 | FPS medio | Frames > 33 ms | Resultado |\n" +
    "| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- |";
  const lines = rows.map((r) => {
    if (r.error) return `| \`${r.game}\` | ${r.skin} | — | — | — | — | — | — | No medible: ${r.error} |`;
    const ok = r.p95 <= THRESHOLD_MS;
    const note = r.finPartida ? " (la partida terminó durante la medición)" : "";
    return `| \`${r.game}\` | ${r.skin} | ${r.p95} | ${r.p95Runs.join(" / ")} | ${r.p50} | ${r.p99} | ${r.fpsMedio} | ${r.framesLargos} | ${ok ? "OK" : "Falla"}${note} |`;
  });
  return [head, ...lines].join("\n");
}

/** Reemplaza (o añade al final) la sección `## heading`, respetando el resto del archivo. */
function upsertSection(content, heading, body) {
  const block = `## ${heading}\n\n${body}\n`;
  const re = new RegExp(`## ${heading}\\n[\\s\\S]*?(?=\\n## |$)`);
  if (re.test(content)) return content.replace(re, block);
  return `${content.trimEnd()}\n\n${block}`;
}

const args = parseArgs(process.argv.slice(2));
const fase = args.fase ?? "base";
const reps = Number(args.reps ?? 3);
const url = args.url ?? "http://localhost:3000";
const control = fase === "control";
const heading = control ? "Control" : fase === "despues" ? "Después" : "Línea base";
const matrix = control
  ? ["rocas", "caida", "serpiente", "frogger", "bloque-buster", "cruce-neon"].map((game) => ({
      game,
      skin: "-",
    }))
  : MATRIX;

const rows = [];
for (const combo of matrix) {
  console.log(`Midiendo ${combo.game} / ${combo.skin} (${reps} corridas)...`);
  const r = await runCombo(combo, reps, url, control);
  console.log(r.error ? `  ✗ ${r.error}` : `  p95 ${r.p95} ms`);
  rows.push(r);
}

const today = new Date().toISOString().slice(0, 10);
const meta =
  (control
    ? "Control: página de juego con los loops del juego detenidos (`requestAnimationFrame` anulado para la página); mide el coste base de la página. "
    : "") +
  `Medido el ${today} contra ${url} (build de producción). Móvil emulado 390×844, DPR 2, CPU 4x, ` +
  `calentamiento 2 s, muestreo 10 s en reposo (sin entradas). Umbral: mediana del p95 ≤ ${THRESHOLD_MS} ms.`;

let content;
try {
  content = await readFile(OUT, "utf8");
} catch {
  content =
    "# Rendimiento de los juegos (SPEC 12)\n\n" +
    "Resultados de `npm run perf`. Límite conocido: se mide en reposo, sin entradas del jugador.\n";
}
content = upsertSection(content, heading, `${meta}\n\n${renderTable(rows)}`);

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, content, "utf8");
console.log(`\nEscrito ${OUT}`);
