// Private Document Storage & Metadata Service
import { requireSupabase } from './supabase.js';

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
];
export const ALLOWED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const BUCKET = 'documents';

function sanitizeFileName(name) {
  return String(name || 'document')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(-80);
}

export function validateDocumentFile(file) {
  if (!file) throw new Error('Please choose a file to upload.');
  if (file.size <= 0) throw new Error('The selected file is empty.');
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('File is too large. Maximum allowed size is 5 MB.');
  }
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new Error('Unsupported file type. Allowed formats: PDF, JPG, PNG, WEBP.');
  }
  if (file.type && !ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new Error('Unsupported file MIME type. Allowed formats: PDF, JPG, PNG, WEBP.');
  }
}

export async function uploadDocument(userId, file, documentName) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const cleanLabel = String(documentName || '').trim();
  if (!cleanLabel) throw new Error('Please select or enter a document type.');
  validateDocumentFile(file);

  const safeName = sanitizeFileName(file.name);
  const storagePath = `${userId}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await client.storage
    .from(BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      contentType: file.type || undefined,
      upsert: false
    });
  if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

  const { data, error: dbError } = await client
    .from('documents')
    .insert({
      user_id: userId,
      document_name: cleanLabel,
      original_filename: file.name,
      file_path: storagePath,
      mime_type: file.type || null,
      file_size: file.size,
      verification_status: 'Uploaded'
    })
    .select()
    .single();

  if (dbError) {
    // Roll back orphaned file from storage if metadata save fails
    await client.storage.from(BUCKET).remove([storagePath]).catch(() => {});
    throw new Error(`Could not save document record: ${dbError.message}`);
  }

  return data;
}

export async function fetchDocuments(userId) {
  const client = requireSupabase();
  if (!userId) throw new Error('User ID is required.');
  const { data, error } = await client
    .from('documents')
    .select('*')
    .eq('user_id', userId)
    .order('uploaded_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getSignedDocumentUrl(filePath, expiresInSeconds = 300) {
  const client = requireSupabase();
  if (!filePath) throw new Error('Document path is required.');
  const { data, error } = await client.storage
    .from(BUCKET)
    .createSignedUrl(filePath, expiresInSeconds);
  if (error) throw new Error(`Could not create access link: ${error.message}`);
  return data.signedUrl;
}

export async function deleteDocument(userId, documentRecord) {
  const client = requireSupabase();
  const documentId = typeof documentRecord === 'string' ? documentRecord : documentRecord?.document_id;
  const filePath = typeof documentRecord === 'object' ? documentRecord?.file_path : null;
  if (!userId || !documentId) throw new Error('Document ID is required.');

  // Delete storage object first if known (prevents leaving private files orphaned)
  if (filePath && !/^https?:\/\//i.test(filePath)) {
    const { error: storageError } = await client.storage
      .from(BUCKET)
      .remove([filePath]);
    if (storageError) {
      throw new Error(`Could not delete file from storage: ${storageError.message}`);
    }
  }

  const { error: dbError } = await client
    .from('documents')
    .delete()
    .eq('document_id', documentId)
    .eq('user_id', userId);
  if (dbError) throw new Error(`Could not delete document record: ${dbError.message}`);
}
