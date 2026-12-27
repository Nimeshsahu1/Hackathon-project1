// API endpoint for application tracking (user-specific)
import { supabaseAdmin } from "../config.ts";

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
      .from("applications")
      .select(`
        *,
        scholarships (*)
      `)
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
    const body = await req.json();
    const { data: { user } } = await supabaseAdmin.auth.getUser(token);

    const { error } = await supabaseAdmin
      .from("applications")
      .insert({
        user_id: user?.id,
        scholarship_id: body.scholarship_id,
        application_status: body.application_status || "Planning",
        application_date: new Date().toISOString().split('T')[0],
      });

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (method === "PATCH") {
    const body = await req.json();
    const { data: { user } } = await supabaseAdmin.auth.getUser(token);

    const { error } = await supabaseAdmin
      .from("applications")
      .update({
        application_status: body.application_status,
        notes: body.notes,
        updated_at: new Date().toISOString(),
      })
      .eq("application_id", body.application_id)
      .eq("user_id", user?.id);

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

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