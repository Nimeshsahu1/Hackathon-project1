// API endpoint for document uploads (user-specific)
import { supabaseAdmin } from "../config.ts";
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

serve(async (req) => {
  const { method } = req;

  // Get the user's auth token from the request
  const authHeader = req.headers.get("Authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.substring(7)
    : null;

  if (!token) {
    return new Response(
      JSON.stringify({ error: "Authorization token required" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  // Create client with the user's session token
  let userId: string | null = null;
  await supabaseAdmin.auth.getUser(token).then(({ data: { user } }) => {
    userId = user?.id || null;
  });

  if (method === "GET") {
    const { data, error } = await supabaseAdmin
      .from("documents")
      .select("*")
      .eq("user_id", userId);

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (method === "POST") {
    // Handle multipart/form-data for file upload
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const scholarshipId = formData.get("scholarship_id") as string | null;

    if (!file) {
      return new Response(
        JSON.stringify({ error: "No file provided" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const { data: { user } } = await supabaseAdmin.auth.getUser(token);

    // Upload file to Supabase Storage
    const filePath = `documents/${user?.id}/${Date.now()}-${file.name}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("documents")
      .upload(filePath, file);

    if (uploadError) {
      return new Response(
        JSON.stringify({ error: uploadError.message }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Get public URL
    const { data: urlData } = supabaseAdmin.storage
      .from("documents")
      .getPublicUrl(filePath);

    // Save document metadata to database
    const { error: dbError } = await supabaseAdmin
      .from("documents")
      .insert({
        user_id: user?.id,
        document_name: scholarshipId ? `Scholarship Doc (${scholarshipId})` : 'Document',
        original_filename: file.name,
        file_path: filePath,
        file_size: file.size,
        mime_type: file.type,
        uploaded_at: new Date().toISOString(),
      });

    if (dbError) {
      // Clean up storage if DB insert fails
      await supabaseAdmin.storage.from("documents").remove([filePath]);
      return new Response(
        JSON.stringify({ error: dbError.message }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ success: true, data: urlData }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (method === "DELETE") {
    const { file_path } = await req.json();
    const { data: { user } } = await supabaseAdmin.auth.getUser(token);

    const { error } = await supabaseAdmin
      .from("documents")
      .delete()
      .eq("user_id", user?.id)
      .eq("file_path", file_path);

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Also remove from storage
    await supabaseAdmin.storage.from("documents").remove([file_path]);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json" },
  });
});