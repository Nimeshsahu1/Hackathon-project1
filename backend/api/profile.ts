// API endpoint for user profile (user-specific)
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

  let userId: string | null = null;
  await supabaseAdmin.auth.getUser(token).then(({ data: { user } }) => {
    userId = user?.id || null;
  });

  if (method === "GET") {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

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

  if (method === "PATCH") {
    const body = await req.json();
    const { data: { user } } = await supabaseAdmin.auth.getUser(token);

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: body.full_name,
        bio: body.bio,
        avatar_url: body.avatar_url,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user?.id);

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