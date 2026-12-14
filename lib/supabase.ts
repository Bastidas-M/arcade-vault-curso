import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(url, key);

export interface ScoreRow {
  id: string;
  game_id: string;
  player_name: string;
  score: number;
  created_at: string;
}
