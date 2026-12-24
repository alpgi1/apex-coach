import { msg } from '../i18n/language';
import { Session, Subscription } from '@supabase/supabase-js';
import { create } from 'zustand';
import { getSupabase } from '../lib/supabase';
let generation = 0;

let authSubscription: Subscription | null = null;

type Closure = 'PENDING' | 'DELETED';
interface AuthState {
    closure: Closure | null;
    lockAccount: (id: string, state: Closure) => void;
    session: Session | null;
    isLoading: boolean;
    isInitialized: boolean;
    initialize: () => Promise<void>;
    signIn: (email: string, password: string) => Promise<void>;
    signUp: (email: string, password: string) => Promise<boolean>;
    signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
    closure: null,
    lockAccount: (id, closure) => {
        if (get().session?.user.id === id) set({ closure });
    },
    session: null,
    isLoading: false,
    isInitialized: false,

    initialize: async () => {
        const instance = ++generation;
        authSubscription?.unsubscribe();
        const auth = getSupabase().auth;
        let timeout: ReturnType<typeof setTimeout> | undefined;
        try {
            const {
                data: { session },
                error,
            } = await Promise.race([
                auth.getSession(),
                new Promise<never>((_, reject) => {
                    timeout = setTimeout(() => reject(new Error(msg('Giriş yanıt vermedi'))), 12000);
                }),
            ]);
            if (instance !== generation) return;
            if (error) throw error;
            authSubscription = auth.onAuthStateChange((_event, next) => {
                if (generation === instance)
                    set((state) => ({
                        session: next,
                        closure: next?.user.id === state.session?.user.id ? state.closure : null,
                    }));
            }).data.subscription;
            set({ session, isInitialized: true });
        } finally {
            clearTimeout(timeout);
        }
    },

    signIn: async (email: string, password: string) => {
        if (get().isLoading) throw new Error(msg('İşlem sürüyor'));
        set({ isLoading: true });
        try {
            const { error } = await getSupabase().auth.signInWithPassword({ email, password });
            if (error) throw error;
        } finally {
            set({ isLoading: false });
        }
    },

    signUp: async (email: string, password: string) => {
        if (get().isLoading) throw new Error(msg('İşlem sürüyor'));
        set({ isLoading: true });
        try {
            const { error, data } = await getSupabase().auth.signUp({ email, password });
            if (error) throw error;
            return !!data.session;
        } finally {
            set({ isLoading: false });
        }
    },

    signOut: async () => {
        const { error } = await getSupabase().auth.signOut({ scope: 'local' });
        if (error) throw error;
    },
}));
