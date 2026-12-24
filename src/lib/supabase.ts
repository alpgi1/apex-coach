import { msg } from '../i18n/language';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

let client: ReturnType<typeof buildClient> | undefined;
const buildClient = () =>
    createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
            storage: AsyncStorage,
            autoRefreshToken: true,
            persistSession: true,
            detectSessionInUrl: false,
        },
    });
export function getSupabase() {
    if (!supabaseUrl || !supabaseAnonKey) throw new Error(msg('Giriş hizmeti yapılandırılmadı.'));
    return (client ??= buildClient());
}
