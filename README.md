# Clarq Landing Page

A modern landing page with email waitlist functionality and ChatGPT-style animations.

## Features

- 🎨 Modern animated landing page with GSAP
- 📧 Email waitlist with duplicate prevention
- 📊 Database integration with Supabase
- ✉️ Automated confirmation emails via Resend
- 📱 Fully responsive design
- 🚀 Production-ready

## Quick Start

### 1. Environment Setup

Create a `.env` file in the project root:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
RESEND_API_KEY=your_resend_api_key
```

### 2. Database Setup

Create the `waitlist` table in your Supabase project:

```sql
CREATE TABLE waitlist (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  referrer TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX waitlist_email_unique ON waitlist (lower(email));
ALTER TABLE waitlist DISABLE ROW LEVEL SECURITY;
```

### 3. Install & Run

```bash
npm install
npm start
```

## API Endpoints

- `POST /api/send-confirmation-email` - Add email to waitlist
- `GET /api/health` - Health check

## Tech Stack

- **Frontend**: Vanilla JS, GSAP, CSS3
- **Backend**: Node.js, Express
- **Database**: Supabase (PostgreSQL)
- **Email**: Resend
- **Deployment**: Vercel-ready

## Production Notes

- Environment variables are required for production
- Database uses case-insensitive unique constraint for emails
- Email service gracefully handles failures
- Health check endpoint available at `/api/health`

## License

MIT License