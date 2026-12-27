// Backend API Configuration
// This module provides configuration for server-side operations

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Environment variables (set in Supabase Edge Function)
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || Deno.env.get("SUPABASE_PROJECT_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

export const supabaseAdmin = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

// API endpoints
export const API_ROUTES = {
  scholarships: "/api/scholarships",
  saved: "/api/saved",
  applications: "/api/applications",
  documents: "/api/documents",
  profile: "/api/profile",
};

// HTTP header constants
export const AUTH_HEADER = "Authorization";
export const BEARER_PREFIX = "Bearer ";