// API endpoint for fetching scholarships
import { supabaseAdmin } from "../config.ts";

serve(async (req) => {
  const { method } = req;

  if (method === "GET") {
    // Fetch all scholarships (public read)
    const { data, error } = await supabaseAdmin
      .from("scholarships")
      .select("*")
      .order("created_at", { ascending: false });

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

  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { "Content-Type": "application/json" },
  });
});