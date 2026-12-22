import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { createClient, processLock, type User } from '@supabase/supabase-js';
import type { Database } from '../../supabase/database.types';

export type GymRole = 'member' | 'trainer' | 'owner';
export type GymMembership = {
  gymId: string;
  gymName: string;
  role: GymRole;
  status: string;
};
export type VerifiedAccess = {
  userId: string;
  email: string;
  displayName: string;
  membership: GymMembership;
  memberships: GymMembership[];
};
export type VerifiedPlatformAccess = { userId: string; email: string; displayName: string; isSuperAdmin: true };

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Only a publishable key belongs in an Expo bundle. Never add a service-role key here. */
export const supabase = url && publishableKey
  ? createClient<Database>(url, publishableKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
        lock: processLock,
      },
    })
  : null;

if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export async function getVerifiedAccess(user: User, requestedRole?: GymRole): Promise<VerifiedAccess | null> {
  if (!supabase) return null;

  // Memberships are assigned by trusted provisioning and read through RLS.
  const { data, error } = await supabase
    .from('gym_memberships')
    .select('gym_id, role, status, gyms!gym_memberships_gym_id_fkey(name)')
    .eq('user_id', user.id);
  if (error) throw error;

  const memberships: GymMembership[] = (data ?? [])
    .filter((row) => row.status === 'active' && isGymRole(row.role))
    .map((row) => ({
      gymId: row.gym_id,
      gymName: extractGymName(row.gyms),
      role: row.role as GymRole,
      status: row.status,
    }));
  const membership = memberships.find((item) => item.role === requestedRole) ?? memberships[0];
  if (!membership) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? '',
    displayName: profile?.display_name?.trim() || user.email?.split('@')[0] || 'Member',
    membership,
    memberships,
  };
}

/** The RPC checks private.platform_admins on the server; no client-selected role is trusted. */
export async function getVerifiedPlatformAccess(user: User): Promise<VerifiedPlatformAccess | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_my_access');
  if (error) throw error;
  if (data?.[0]?.is_super_admin !== true) return null;
  const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
  return {
    userId: user.id,
    email: user.email ?? '',
    displayName: profile?.display_name?.trim() || user.email?.split('@')[0] || 'Admin',
    isSuperAdmin: true,
  };
}

function isGymRole(value: string): value is GymRole {
  return value === 'member' || value === 'trainer' || value === 'owner';
}

function extractGymName(value: unknown): string {
  if (Array.isArray(value)) return extractGymName(value[0]);
  if (value && typeof value === 'object' && 'name' in value && typeof value.name === 'string') return value.name;
  return 'Your gym';
}
