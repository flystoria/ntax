import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://tpnzpnqxitfxulhqhevd.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_8XFGpP9H9Dii-wT_AV5N7Q_xnx7FJJU';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);