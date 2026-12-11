import { supabase, isSupabaseConfigured } from '../supabase.js';

async function testSupabase() {
  if (!isSupabaseConfigured() || !supabase) {
    console.log('Supabase is not configured (SUPABASE_URL / SUPABASE_KEY unset). Skipping optional mirror check.');
    return;
  }

  console.log('Testing Supabase direct operations...');
  const { data: policies, error: polErr } = await supabase.from('policies').select('*');
  console.log('Policies query:', { count: policies?.length, error: polErr });

  const { data: users, error: usrErr } = await supabase.from('users').select('*');
  console.log('Users query:', { count: users?.length, error: usrErr });
}

testSupabase();
