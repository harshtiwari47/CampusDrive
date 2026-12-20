import type { OrganizationMembership, Profile } from '@shared/types';
import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api } from '@/lib/api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  memberships: OrganizationMembership[];
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    fullName: string;
    rollNumber?: string;
  }) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([]);
  const [loading, setLoading] = useState(true);

  // Prevent duplicate /api/me requests when getSession() and onAuthStateChange(INITIAL_SESSION)
  // both fire on mount for the same authenticated user.
  const loadedUserIdRef = useRef<string | null>(null);
  const inFlightPromiseRef = useRef<Promise<void> | null>(null);

  const loadProfileData = useCallback(async (activeSession: Session | null, force = false) => {
    if (!activeSession) {
      loadedUserIdRef.current = null;
      inFlightPromiseRef.current = null;
      setProfile(null);
      setMemberships([]);
      return;
    }

    const userId = activeSession.user.id;
    if (!force && loadedUserIdRef.current === userId) {
      return;
    }
    if (!force && inFlightPromiseRef.current) {
      return inFlightPromiseRef.current;
    }

    const task = api
      .getMe()
      .then((me) => {
        loadedUserIdRef.current = userId;
        setProfile(me.profile);
        setMemberships(me.memberships);
      })
      .catch((err) => {
        console.error('[CampusDrive] Failed to load profile:', err);
      })
      .finally(() => {
        if (inFlightPromiseRef.current === task) {
          inFlightPromiseRef.current = null;
        }
      });

    inFlightPromiseRef.current = task;
    return task;
  }, []);

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await loadProfileData(data.session);
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      const shouldForce = event === 'USER_UPDATED';
      if (event === 'SIGNED_OUT' || !nextSession) {
        await loadProfileData(null);
      } else if (event !== 'TOKEN_REFRESHED') {
        await loadProfileData(nextSession, shouldForce);
      }
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfileData]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (input: {
    email: string;
    password: string;
    fullName: string;
    rollNumber?: string;
  }) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName,
          roll_number: input.rollNumber || null,
        },
      },
    });
    if (error) throw error;
    return { needsEmailConfirmation: !data.session };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    loadedUserIdRef.current = null;
    inFlightPromiseRef.current = null;
    setProfile(null);
    setMemberships([]);
  };

  const refreshProfile = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    await loadProfileData(data.session, true);
  }, [loadProfileData]);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        memberships,
        loading,
        configured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
