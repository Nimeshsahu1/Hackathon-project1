// Scholarship Service
import { requireSupabase } from './supabase.js';

export async function fetchScholarships() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('scholarships')
    .select('*')
    .order('deadline', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchScholarshipById(id) {
  const client = requireSupabase();
  if (!id) return null;
  const { data, error } = await client
    .from('scholarships')
    .select('*')
    .eq('scholarship_id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchSavedScholarships(userId) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const { data, error } = await client
    .from('saved_scholarships')
    .select('id, scholarship_id, created_at, scholarships(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || [])
    .map(item => item.scholarships)
    .filter(Boolean);
}

export async function fetchSavedIds(userId) {
  const client = requireSupabase();
  if (!userId) return new Set();
  const { data, error } = await client
    .from('saved_scholarships')
    .select('scholarship_id')
    .eq('user_id', userId);
  if (error) throw error;
  return new Set((data || []).map(row => row.scholarship_id));
}

export async function saveScholarship(userId, scholarshipId) {
  const client = requireSupabase();
  if (!userId || !scholarshipId) throw new Error('User and scholarship are required.');
  const { data, error } = await client
    .from('saved_scholarships')
    .upsert(
      { user_id: userId, scholarship_id: scholarshipId },
      { onConflict: 'user_id,scholarship_id', ignoreDuplicates: true }
    )
    .select();
  if (error) throw error;
  return data;
}

export async function removeSavedScholarship(userId, scholarshipId) {
  const client = requireSupabase();
  if (!userId || !scholarshipId) throw new Error('User and scholarship are required.');
  const { error } = await client
    .from('saved_scholarships')
    .delete()
    .eq('user_id', userId)
    .eq('scholarship_id', scholarshipId);
  if (error) throw error;
}
