export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
  cover: string;
  color: "cyan" | "magenta" | "yellow" | "green";
  best: number;
  plays: string;
}

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export type RouteName = "home" | "biblioteca" | "detalle" | "player" | "auth" | "cuenta" | "salon" | "about";

export interface Route {
  name: RouteName;
  id?: string;
}
