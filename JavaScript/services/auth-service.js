// Authentication Service
import { supabase, isSupabaseConfigured, requireSupabase } from './supabase.js';

export function formatAuthError(err) {
  const msg = String(err?.message || err || 'Authentication request failed.');
  if (/invalid login credentials/i.test(msg)) return 'Invalid email or password. Please try again.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email address before logging in.';
  if (/user already registered|already exists/i.test(msg)) return 'An account with this email already exists. Try logging in instead.';
  if (/password should be at least|weak password/i.test(msg)) return 'Please choose a stronger password (at least 6 characters).';
  if (/rate limit|too many requests/i.test(msg)) return 'Too many attempts. Please wait a moment and try again.';
  return msg;
}

export async function signUp(email, password, fullName) {
  const client = requireSupabase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  if (!cleanName) throw new Error('Please enter your full name.');
  if (!cleanEmail) throw new Error('Please enter a valid email address.');
  if (!password || password.length < 6) throw new Error('Password must be at least 6 characters.');

  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: { full_name: cleanName },
      emailRedirectTo: new URL('dashboard.html', window.location.href).href
    }
  });
  if (error) throw new Error(formatAuthError(error));
  return data;
}

export async function signIn(email, password) {
  const client = requireSupabase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !password) throw new Error('Please enter both your email and password.');

  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password
  });
  if (error) throw new Error(formatAuthError(error));
  return data;
}

export async function signOut() {
  const client = requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) throw new Error(formatAuthError(error));
}

export async function resetPassword(email) {
  const client = requireSupabase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) throw new Error('Please enter your email address.');

  const redirectTo = new URL('login.html', window.location.href).href;
  const { data, error } = await client.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
  if (error) throw new Error(formatAuthError(error));
  return data;
}

export async function updatePassword(newPassword) {
  const client = requireSupabase();
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const { data, error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw new Error(formatAuthError(error));
  return data;
}

export async function getSession() {
  if (!isSupabaseConfigured) return null;
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

export async function getCurrentUser() {
  if (!isSupabaseConfigured) return null;
  const session = await getSession();
  if (!session) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export function onAuthStateChange(callback) {
  if (!isSupabaseConfigured) return { data: { subscription: { unsubscribe() {} } } };
  return supabase.auth.onAuthStateChange(callback);
}
