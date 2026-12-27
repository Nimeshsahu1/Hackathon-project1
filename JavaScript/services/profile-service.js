// Profile & User Settings Service
import { requireSupabase } from './supabase.js';

const EDITABLE_PROFILE_FIELDS = [
  'full_name',
  'email',
  'phone',
  'date_of_birth',
  'state',
  'city',
  'college',
  'education_level',
  'current_year',
  'stream',
  'annual_family_income',
  'academic_marks',
  'category'
];

function sanitizeProfilePayload(raw) {
  const clean = {};
  for (const field of EDITABLE_PROFILE_FIELDS) {
    if (!(field in raw)) continue;
    const val = raw[field];
    if (field === 'annual_family_income' || field === 'academic_marks') {
      if (val === '' || val === null || val === undefined) {
        clean[field] = null;
      } else {
        const num = Number(val);
        if (Number.isNaN(num) || num < 0) {
          throw new Error(`Please enter a valid number for ${field.replaceAll('_', ' ')}.`);
        }
        if (field === 'academic_marks' && num > 100) {
          throw new Error('Academic marks must be between 0 and 100.');
        }
        clean[field] = num;
      }
    } else if (field === 'date_of_birth') {
      clean[field] = val && String(val).trim() ? String(val).trim() : null;
    } else {
      const str = val === null || val === undefined ? '' : String(val).trim();
      if (field === 'full_name' && !str) {
        throw new Error('Full name is required.');
      }
      if (field === 'email' && !str) {
        throw new Error('Email address is required.');
      }
      clean[field] = str || null;
    }
  }
  return clean;
}

export async function fetchProfile(userId) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId, profileData) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const payload = sanitizeProfilePayload(profileData);
  const { data, error } = await client
    .from('profiles')
    .upsert({ user_id: userId, ...payload }, { onConflict: 'user_id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchUserSettings(userId) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const { data, error } = await client
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data || {
    user_id: userId,
    theme: 'light',
    compact_view: false,
    notification_preferences: true
  };
}

export async function updateUserSettings(userId, settingsData) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const payload = { user_id: userId };
  if ('theme' in settingsData) {
    if (settingsData.theme !== 'light' && settingsData.theme !== 'dark') {
      throw new Error('Invalid theme value.');
    }
    payload.theme = settingsData.theme;
  }
  if ('compact_view' in settingsData) {
    payload.compact_view = Boolean(settingsData.compact_view);
  }
  if ('notification_preferences' in settingsData) {
    payload.notification_preferences = Boolean(settingsData.notification_preferences);
  }

  const { data, error } = await client
    .from('user_settings')
    .upsert(payload, { onConflict: 'user_id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}
