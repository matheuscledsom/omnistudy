import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { validateSupabaseConfig } from '../domain/authErrors';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

const configCheck = validateSupabaseConfig(supabaseUrl, supabaseAnonKey);

export const isSupabaseConfigured = configCheck.valid;
export const supabaseConfigError = configCheck.error;

export const supabase: SupabaseClient | null =
  configCheck.valid && supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null;
