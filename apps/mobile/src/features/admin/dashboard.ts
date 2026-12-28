import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import type { Period } from './format';

// PostgREST's code for a function it doesn't know.
const MISSING_FUNCTION = 'PGRST202';

/** What admin_dashboard answers. Totals count every account. */
export type Dashboard = {
  today: string;
  first_day: string;
  /** Days in each column of the charts: 1 or 7. */
  bucket_days: number;
  accounts: { total: number; new: number; new_before: number; sharing_usage: number };
  /** Accounts that did something, not only opened the app. */
  active: { today: number; week: number; period: number; period_before: number };
  /** Accounts at least a week old, and how many were active a week after joining. */
  returning: { total: number; came_back: number };
  series: { day: string; active: number; joined: number }[];
  steps: { joined: number; welcomed: number; garment: number; outfit: number; worn: number };
  usage: {
    garments_added: number;
    garment_uses: number;
    outfit_uses: number;
    ai_outfits: number;
    ai_outfits_saved: number;
    manual_outfits: number;
    ai_outfit_requests: number;
    ai_photo_requests: number;
  };
  premium: { near_garment_limit: number; reached_ai_limit: number };
  members: Member[];
};

/** One account. The detail is null unless she agreed to share how she uses the app. */
export type Member = {
  id: string;
  joined_on: string;
  shares_usage: boolean;
  last_active_on: string | null;
  active_days: number | null;
  garments: number | null;
  saved_outfits: number | null;
};

/** What the function admin-posthog answers. */
export type PostHogAnswer =
  | { configured: false }
  | {
      configured: true;
      url: string;
      usage: {
        people: number;
        opens: number;
        installed_opens: number;
        series: { day: string; opens: number }[];
        events: { name: string; count: number; people: number }[];
      };
    };

/**
 * Whether to show the way to the panel. It only decides what is drawn: the
 * database checks it again before giving any data.
 */
export function useIsAdmin() {
  return useQuery({
    queryKey: ['is-admin'],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc('is_admin');
      if (error) throw error;
      return data === true;
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useDashboard(period: Period) {
  return useQuery({
    queryKey: ['admin-dashboard', period],
    queryFn: async (): Promise<Dashboard> => {
      const { data, error } = await supabase.rpc('admin_dashboard', { period_days: period });
      if (error) throw error;
      return data as Dashboard;
    },
    // Changing the period keeps the numbers on screen until the new ones arrive.
    placeholderData: keepPreviousData,
  });
}

/** Garments of every account. null until the database has the migration that counts them. */
export function useGarmentTotal() {
  return useQuery({
    queryKey: ['admin-garment-total'],
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await supabase.rpc('admin_garment_total');
      if (error?.code === MISSING_FUNCTION) return null;
      if (error) throw error;
      return data as number;
    },
  });
}

export function usePostHog(period: Period) {
  return useQuery({
    queryKey: ['admin-posthog', period],
    queryFn: async (): Promise<PostHogAnswer> => {
      const { data, error } = await supabase.functions.invoke<PostHogAnswer>('admin-posthog', {
        method: 'POST',
        body: { days: period },
        timeout: 30_000,
      });
      if (error) throw error;
      if (!data) throw new Error('Empty answer');
      return data;
    },
    placeholderData: keepPreviousData,
    // PostHog limits how much can be read per hour.
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
