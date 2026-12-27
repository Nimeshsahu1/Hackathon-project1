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
      .eq("user_id", userId)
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

    // Build update payload from frontend profile fields
    const updatePayload: Record<string, unknown> = {};
    if (body.full_name !== undefined) updatePayload.full_name = body.full_name;
    if (body.phone !== undefined) updatePayload.phone = body.phone;
    if (body.date_of_birth !== undefined) updatePayload.date_of_birth = body.date_of_birth;
    if (body.state !== undefined) updatePayload.state = body.state;
    if (body.city !== undefined) updatePayload.city = body.city;
    if (body.college !== undefined) updatePayload.college = body.college;
    if (body.education_level !== undefined) updatePayload.education_level = body.education_level;
    if (body.current_year !== undefined) updatePayload.current_year = body.current_year;
    if (body.stream !== undefined) updatePayload.stream = body.stream;
    if (body.category !== undefined) updatePayload.category = body.category;
    if (body.annual_family_income !== undefined) updatePayload.annual_family_income = body.annual_family_income;
    if (body.academic_marks !== undefined) updatePayload.academic_marks = body.academic_marks;
    updatePayload.updated_at = new Date().toISOString();

    const { error } = await supabaseAdmin
      .from("profiles")
      .update(updatePayload)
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