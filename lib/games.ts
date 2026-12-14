import { supabase } from './supabase';

export interface GameRow {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: string;
  cover: string;
  color: string;
  best: number;
  plays: string;
}

export async function fetchGames(): Promise<GameRow[]> {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .order('title');
  if (error) {
    console.error('[fetchGames]', error.message);
    return [];
  }
  return data as GameRow[];
}

export async function fetchGame(id: string): Promise<GameRow | null> {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('id', id)
    .single();
  if (error) {
    console.error('[fetchGame]', error.message);
    return null;
  }
  return data as GameRow;
}
