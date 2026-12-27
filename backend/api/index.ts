// Main API router - dispatches requests to appropriate endpoint handlers
import { supabaseAdmin } from "../config.ts";
import { scholarships } from "./scholarships.ts";
import { saved } from "./saved.ts";
import { applications } from "./applications.ts";
import { documents } from "./documents.ts";
import { profile } from "./profile.ts";

// Route mapping
const ROUTES = {
  [scholarships.path]: scholarships.handler,
  [saved.path]: saved.handler,
  [applications.path]: applications.handler,
  [documents.path]: documents.handler,
  [profile.path]: profile.handler,
};

serve(async (req) => {
  const url = new URL(req.url);

  // Handle CORS
  req.headers.set("Access-Control-Allow-Origin", "*");
  req.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  req.headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");

  // Handle OPTIONS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  // Try to match route
  const handler = ROUTES[url.pathname];
  if (handler) {
    return handler(req);
  }

  // Return 404 for unmatched routes
  return new Response(
    JSON.stringify({ error: "Not found" }),
    { status: 404, headers: { "Content-Type": "application/json" } }
  );
});