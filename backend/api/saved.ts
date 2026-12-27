// API endpoint for saved scholarships (user-specific)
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
  const supabaseUser = supabaseAdmin
    .auth.getUser(token)
    .then(({ data: { user } }) => {
      if (!user) {
        return new Response(
          JSON.stringify({ error: "Invalid or expired token" }),
          { status: 401, headers: { "Content-Type": "application/json" } }
        );
      }
      return user;
    });

  if (method === "GET") {
    const { data, error } = await supabaseAdmin
      .from("saved_scholarships")
      .select(`
        *,
        scholarships (*)
      `)
      .eq("user_id", (await supabaseUser).user.id);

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
    const { data: { user } } = await supabaseUser;

    const { error } = await supabaseAdmin
      .from("saved_scholarships")
      .insert({
        user_id: user.id,
        scholarship_id: body.scholarship_id,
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

  if (method === "DELETE") {
    const { scholarship_id } = await req.json();
    const { data: { user } } = await supabaseUser;

    const { error } = await supabaseAdmin
      .from("saved_scholarships")
      .delete()
      .match({ user_id: user.id, scholarship_id });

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