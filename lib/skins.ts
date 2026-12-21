export type SkinId = "clasico" | "neon" | "retro";

export const SKIN_OPTIONS: { id: SkinId; label: string }[] = [
  { id: "clasico", label: "CLÁSICO" },
  { id: "neon", label: "NEON" },
  { id: "retro", label: "RETRO" },
];

/** Ids de juegos que ya soportan el prop `skin`. */
export const SKINNABLE_GAMES = ["rocas", "caida", "serpiente", "frogger"];
