# Clarq Landing Page

## Quick Start

### 1. Environment Setup

Create a `.env` file in the project root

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

## License

MIT License