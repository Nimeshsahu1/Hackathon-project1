# ScholarGuide AI Backend API

This directory contains the backend API routes for the ScholarGuide AI full-stack application, built with Supabase Edge Functions and Deno.

## Overview

The backend provides REST API endpoints for:
- Scholarship management
- Saved scholarships
- Application tracking
- Document uploads
- User profile management

## Directory Structure

```
backend/
├── api/
│   ├── index.ts          # Main route dispatcher
│   ├── config.ts         # Supabase admin client configuration
│   ├── scholarships.ts   # GET /api/scholarships
│   ├── saved.ts          # GET/POST/DELETE /api/saved
│   ├── applications.ts   # GET/POST/PATCH /api/applications
│   ├── documents.ts      # GET/POST/DELETE /api/documents
│   └── profile.ts        # GET/PATCH /api/profile
└── README.md
```

## Setup

### Prerequisites

1. Create a Supabase project at <https://supabase.com>
2. Run the SQL migrations:
   - `database/schema.sql` - Complete database schema
   - `database/policies.sql` - Row Level Security policies
   - `database/seed.sql` - Sample scholarship data

3. Configure environment variables:
   - `SUPABASE_URL` - Your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` - Your service role key (for backend only)

### Running the Server

This backend uses Deno Deploy or local Deno runtime:

```bash
# Local development
deno task serve

# Or run directly
deno run --allow-net --allow-env backend/api/index.ts
```

### CORS

All endpoints include CORS headers:
- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`
- `Access-Control-Allow-Headers: Authorization, Content-Type`

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/scholarships` | GET | Fetch all scholarships (public) |
| `/api/saved` | GET | Fetch user's saved scholarships |
| `/api/saved` | POST | Save a scholarship |
| `/api/saved` | DELETE | Remove a saved scholarship |
| `/api/applications` | GET | Fetch user's applications |
| `/api/applications` | POST | Create new application |
| `/api/applications` | PATCH | Update application status |
| `/api/documents` | GET | Fetch user's documents |
| `/api/documents` | POST | Upload a document |
| `/api/documents` | DELETE | Delete a document |
| `/api/profile` | GET | Fetch user profile |
| `/api/profile` | PATCH | Update user profile |

## Security

- All user-specific endpoints require Bearer authentication token
- Row Level Security (RLS) enforced at database level
- Supabase Auth handles password storage (never plain-text)
- Service role key used only in backend (never exposed to frontend)
- File uploads validated for type and size

## Development

- Written in TypeScript for type safety
- Uses Supabase Admin SDK for backend operations
- ES modules with Deno compatibility
- All responses are JSON formatted