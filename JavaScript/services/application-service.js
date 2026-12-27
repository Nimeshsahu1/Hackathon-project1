// Application Tracker Service
import { requireSupabase } from './supabase.js';
import { APP_STATUSES } from '../utils/constants.js';

function validateStatus(status) {
  if (!APP_STATUSES.includes(status)) {
    throw new Error('Invalid application status.');
  }
}

export async function fetchApplications(userId) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const { data, error } = await client
    .from('applications')
    .select('*, scholarships(scholarship_id, scholarship_name, provider, deadline, scholarship_type, scholarship_amount)')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(app => ({
    ...app,
    scholarship_name: app.scholarships?.scholarship_name || 'Unknown scholarship',
    provider: app.scholarships?.provider || '',
    deadline: app.scholarships?.deadline || null
  }));
}

export async function upsertApplication(userId, scholarshipId, status, notes) {
  const client = requireSupabase();
  if (!userId || !scholarshipId) throw new Error('Please select a valid scholarship.');
  validateStatus(status);
  const payload = {
    user_id: userId,
    scholarship_id: scholarshipId,
    application_status: status,
    application_date: new Date().toISOString().split('T')[0],
    notes: notes !== undefined ? String(notes).trim() || null : null
  };
  const { data, error } = await client
    .from('applications')
    .upsert(payload, { onConflict: 'user_id,scholarship_id' })
    .select('*, scholarships(scholarship_id, scholarship_name, provider, deadline)')
    .single();
  if (error) throw error;
  return data;
}

export async function addApplication(userId, scholarshipId, status, notes) {
  return upsertApplication(userId, scholarshipId, status, notes);
}

export async function updateApplication(userId, applicationId, status, notes) {
  const client = requireSupabase();
  if (!userId || !applicationId) throw new Error('Application ID is required.');
  validateStatus(status);
  const payload = { application_status: status };
  if (notes !== undefined) {
    payload.notes = String(notes).trim() || null;
  }
  const { data, error } = await client
    .from('applications')
    .update(payload)
    .eq('application_id', applicationId)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function removeApplication(userId, applicationId) {
  const client = requireSupabase();
  if (!userId || !applicationId) throw new Error('Application ID is required.');
  const { error } = await client
    .from('applications')
    .delete()
    .eq('application_id', applicationId)
    .eq('user_id', userId);
  if (error) throw error;
}
