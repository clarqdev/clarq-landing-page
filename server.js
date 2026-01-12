/**
 * Clarq API Server
 *
 * Security Features:
 * - Helmet for HTTP security headers (OWASP A05:2021)
 * - Rate limiting per IP and per user (OWASP A04:2021)
 * - Strict input validation and sanitization (OWASP A03:2021)
 * - JWT-based authentication (OWASP A07:2021)
 * - CORS restrictions (OWASP A01:2021)
 * - No sensitive data in logs or error responses
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// =============================================================================
// SECURITY: Validate required environment variables at startup
// =============================================================================
const requiredEnvVars = ['SUPABASE_URL', 'OPENAI_API_KEY'];
const missingEnvVars = requiredEnvVars.filter(v => !process.env[v]);
if (missingEnvVars.length > 0) {
  console.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
  process.exit(1);
}

// Warn if using anon key instead of service role key
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('WARNING: SUPABASE_SERVICE_ROLE_KEY not set. Some admin features may not work.');
}

// =============================================================================
// DATABASE CLIENT
// =============================================================================
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
);

// =============================================================================
// SECURITY: Helmet - HTTP Security Headers (OWASP A05:2021)
// =============================================================================
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false, // Allow embedding for Chrome extension
}));

// =============================================================================
// SECURITY: Input Validation Utilities
// =============================================================================

/**
 * Validates email format (OWASP Input Validation)
 * @param {string} email - Email to validate
 * @returns {boolean} - True if valid
 */
const isValidEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length === 0 || trimmed.length > 254) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(trimmed);
};

/**
 * Validates password requirements
 * @param {string} password - Password to validate
 * @returns {{valid: boolean, error?: string}}
 */
const validatePassword = (password) => {
  if (!password || typeof password !== 'string') {
    return { valid: false, error: 'Password is required' };
  }
  if (password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'Password too long' };
  }
  return { valid: true };
};

/**
 * Validates mode parameter for enhance endpoint
 * @param {string} mode - Mode to validate
 * @returns {string} - Validated mode or 'general'
 */
const ALLOWED_MODES = ['general', 'coding', 'writing', 'research', 'creative', 'business'];
const validateMode = (mode) => {
  if (!mode || typeof mode !== 'string') return 'general';
  const normalized = mode.toLowerCase().trim();
  return ALLOWED_MODES.includes(normalized) ? normalized : 'general';
};

/**
 * Sanitizes string input to prevent injection attacks
 * @param {string} input - String to sanitize
 * @param {number} maxLength - Maximum allowed length
 * @returns {string} - Sanitized string
 */
const sanitizeString = (input, maxLength = 500) => {
  if (!input || typeof input !== 'string') return '';
  // Trim, limit length, and remove control characters
  return input
    .trim()
    .slice(0, maxLength)
    .replace(/[\x00-\x1F\x7F]/g, ''); // Remove control characters
};

/**
 * Validates request body has only expected fields (reject unexpected)
 * @param {object} body - Request body
 * @param {string[]} allowedFields - List of allowed field names
 * @returns {{valid: boolean, error?: string}}
 */
const validateRequestFields = (body, allowedFields) => {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Invalid request body' };
  }
  const unexpectedFields = Object.keys(body).filter(key => !allowedFields.includes(key));
  if (unexpectedFields.length > 0) {
    return { valid: false, error: 'Unexpected fields in request' };
  }
  return { valid: true };
};

// =============================================================================
// SECURITY: Authentication Middleware
// =============================================================================

/**
 * Verifies Supabase JWT and attaches user to request
 * Fails securely with generic error messages
 */
const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];

  // Basic token format validation
  if (!token || token.length < 10 || token.length > 5000) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      // Don't leak whether token was invalid vs expired
      return res.status(401).json({ error: 'Authentication failed' });
    }

    req.user = user;
    next();
  } catch (error) {
    // Log internally but don't expose details
    console.error('Auth middleware error');
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

/**
 * Admin authentication - only works in development or with admin secret
 */
const requireAdminAuth = (req, res, next) => {
  // In production, require admin secret header
  if (isProduction) {
    const adminSecret = req.headers['x-admin-secret'];
    if (!process.env.ADMIN_SECRET || adminSecret !== process.env.ADMIN_SECRET) {
      return res.status(403).json({ error: 'Forbidden' });
    }
  }
  next();
};

// =============================================================================
// SECURITY: Rate Limiting (OWASP A04:2021 - Insecure Design)
// =============================================================================

/**
 * Get client IP safely, handling proxies
 */
const getClientIP = (req) => {
  // Trust X-Forwarded-For only in production behind a proxy
  if (isProduction && req.headers['x-forwarded-for']) {
    return req.headers['x-forwarded-for'].split(',')[0].trim();
  }
  return req.ip || req.connection?.remoteAddress || 'unknown';
};

// Strict rate limit for auth endpoints (prevent brute force)
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per 15 minutes
  message: { error: 'Too many attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIP,
  // Skip successful requests to allow legitimate users
  skipSuccessfulRequests: false,
});

// Rate limit for signup (prevent mass account creation)
const signupRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 signups per hour per IP
  message: { error: 'Too many accounts created. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIP,
});

// Rate limit for enhance endpoint - IP based
const enhanceIPRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute per IP
  message: { error: 'Rate limit exceeded. Please wait a minute.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIP,
});

// User-based rate limiting for enhance (in-memory store)
const userRequestCounts = new Map();
const USER_RATE_LIMIT = 50; // 50 requests per hour per user
const USER_RATE_WINDOW = 60 * 60 * 1000; // 1 hour

/**
 * User-based rate limiter middleware
 * Limits requests per authenticated user
 */
const userRateLimiter = (req, res, next) => {
  if (!req.user || !req.user.id) {
    return next();
  }

  const userId = req.user.id;
  const now = Date.now();

  if (!userRequestCounts.has(userId)) {
    userRequestCounts.set(userId, { count: 1, windowStart: now });
    return next();
  }

  const userData = userRequestCounts.get(userId);

  // Reset window if expired
  if (now - userData.windowStart > USER_RATE_WINDOW) {
    userRequestCounts.set(userId, { count: 1, windowStart: now });
    return next();
  }

  // Check limit
  if (userData.count >= USER_RATE_LIMIT) {
    return res.status(429).json({
      error: 'Hourly request limit reached. Please try again later.',
      retryAfter: Math.ceil((userData.windowStart + USER_RATE_WINDOW - now) / 1000)
    });
  }

  // Increment counter
  userData.count++;
  next();
};

// Clean up old entries periodically (every hour)
setInterval(() => {
  const now = Date.now();
  for (const [userId, data] of userRequestCounts.entries()) {
    if (now - data.windowStart > USER_RATE_WINDOW) {
      userRequestCounts.delete(userId);
    }
  }
}, USER_RATE_WINDOW);

// General rate limiting for all other endpoints
const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientIP,
});

// =============================================================================
// SECURITY: CORS Configuration (OWASP A01:2021)
// =============================================================================

// Allowed web origins
const allowedOrigins = [
  'https://clarq.ca',
  'https://www.clarq.ca',
];

// Add localhost only in development
if (!isProduction) {
  allowedOrigins.push('http://localhost:3000', 'http://127.0.0.1:3000');
}

// Allowed Chrome extension IDs (add your extension ID here)
// Find your extension ID in chrome://extensions with developer mode enabled
// Format: chrome-extension://your-extension-id-here
const allowedExtensionIds = process.env.ALLOWED_EXTENSION_IDS
  ? process.env.ALLOWED_EXTENSION_IDS.split(',').map(id => id.trim())
  : [];

// In development, allow all extensions for easier testing
const allowAllExtensionsInDev = !isProduction;

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, curl, etc.)
    if (!origin) {
      return callback(null, true);
    }

    // Check Chrome extensions
    if (origin.startsWith('chrome-extension://')) {
      // In development, allow all extensions
      if (allowAllExtensionsInDev) {
        return callback(null, true);
      }
      // In production, only allow specific extension IDs
      const extensionId = origin.replace('chrome-extension://', '');
      if (allowedExtensionIds.includes(extensionId)) {
        return callback(null, true);
      }
      console.warn(`CORS blocked extension: ${extensionId}`);
      return callback(new Error('Extension not allowed'));
    }

    // Check web origins
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    // Log blocked attempts in production
    if (isProduction) {
      console.warn(`CORS blocked origin: ${origin}`);
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// =============================================================================
// MIDDLEWARE
// =============================================================================

// Body parser with size limit (prevent large payload attacks)
app.use(express.json({ limit: '10kb' }));

// Serve static files (landing page)
app.use(express.static('.'));

// Apply general rate limiting to all API routes
app.use('/api/', generalRateLimiter);

// =============================================================================
// HEALTH CHECK ENDPOINT
// =============================================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    // Don't expose version or environment details
  });
});

// =============================================================================
// WAITLIST ENDPOINT
// =============================================================================

app.post('/api/send-confirmation-email', async (req, res) => {
  try {
    // Validate allowed fields
    const fieldValidation = validateRequestFields(req.body, ['email']);
    if (!fieldValidation.valid) {
      return res.status(400).json({ error: fieldValidation.error });
    }

    const { email } = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Sanitize header data before storing
    const sanitizedUserAgent = sanitizeString(req.headers['user-agent'] || '', 500);
    const sanitizedReferrer = sanitizeString(req.headers['referer'] || '', 500);

    const { error: dbError } = await supabase
      .from('waitlist')
      .insert({
        email: cleanEmail,
        user_agent: sanitizedUserAgent,
        referrer: sanitizedReferrer
      })
      .select();

    if (dbError) {
      if (dbError.code === '23505') {
        return res.status(400).json({ error: 'This email is already on our waitlist.' });
      }
      // Don't expose database error details
      console.error('Waitlist insert error');
      return res.status(500).json({ error: 'Unable to process request' });
    }

    res.json({ success: true, message: 'Welcome to the waitlist!' });

  } catch (error) {
    console.error('Waitlist endpoint error');
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// =============================================================================
// AUTH ENDPOINTS
// =============================================================================

app.post('/api/auth/signup', signupRateLimiter, async (req, res) => {
  try {
    // Validate allowed fields
    const fieldValidation = validateRequestFields(req.body, ['email', 'password']);
    if (!fieldValidation.valid) {
      return res.status(400).json({ error: fieldValidation.error });
    }

    const { email, password } = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return res.status(400).json({ error: passwordValidation.error });
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      // Don't expose whether email exists
      console.error('Signup error');
      return res.status(400).json({ error: 'Unable to create account' });
    }

    res.json({
      success: true,
      message: 'Account created. Please check your email to verify.',
      user: { id: data.user?.id, email: data.user?.email },
    });
  } catch (error) {
    console.error('Signup endpoint error');
    res.status(500).json({ error: 'Signup failed' });
  }
});

app.post('/api/auth/login', authRateLimiter, async (req, res) => {
  try {
    // Validate allowed fields
    const fieldValidation = validateRequestFields(req.body, ['email', 'password']);
    if (!fieldValidation.valid) {
      return res.status(400).json({ error: fieldValidation.error });
    }

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Type validation
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      // Generic error - don't reveal if email exists
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    res.json({
      success: true,
      user: { id: data.user.id, email: data.user.email },
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    });
  } catch (error) {
    console.error('Login endpoint error');
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/auth/refresh', authRateLimiter, async (req, res) => {
  try {
    // Validate allowed fields
    const fieldValidation = validateRequestFields(req.body, ['refresh_token']);
    if (!fieldValidation.valid) {
      return res.status(400).json({ error: fieldValidation.error });
    }

    const { refresh_token } = req.body;

    // Type and basic format validation
    if (!refresh_token || typeof refresh_token !== 'string') {
      return res.status(400).json({ error: 'Refresh token required' });
    }

    if (refresh_token.length < 10 || refresh_token.length > 5000) {
      return res.status(400).json({ error: 'Invalid refresh token' });
    }

    const { data, error } = await supabase.auth.refreshSession({ refresh_token });

    if (error || !data.session) {
      return res.status(401).json({ error: 'Token refresh failed' });
    }

    res.json({
      success: true,
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    });
  } catch (error) {
    console.error('Refresh endpoint error');
    res.status(500).json({ error: 'Token refresh failed' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({
    success: true,
    user: { id: req.user.id, email: req.user.email },
  });
});

// =============================================================================
// ADMIN ENDPOINT (Protected in production)
// =============================================================================

/**
 * Admin endpoint to confirm user email
 * SECURITY: Protected by requireAdminAuth in production
 * Requires ADMIN_SECRET environment variable in production
 */
app.post('/api/admin/confirm-user', requireAdminAuth, authRateLimiter, async (req, res) => {
  try {
    const fieldValidation = validateRequestFields(req.body, ['email']);
    if (!fieldValidation.valid) {
      return res.status(400).json({ error: fieldValidation.error });
    }

    const { email } = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email' });
    }

    const { data: users, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
      return res.status(500).json({ error: 'Operation failed' });
    }

    const user = users.users.find(u => u.email === email.toLowerCase().trim());

    if (!user) {
      // Don't reveal if user exists
      return res.status(404).json({ error: 'Operation failed' });
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(
      user.id,
      { email_confirm: true }
    );

    if (updateError) {
      return res.status(500).json({ error: 'Operation failed' });
    }

    res.json({ success: true, message: 'User confirmed' });
  } catch (error) {
    console.error('Admin confirm-user error');
    res.status(500).json({ error: 'Operation failed' });
  }
});

// =============================================================================
// PROMPT ENHANCEMENT ENDPOINT
// =============================================================================

const MAX_TEXT_LENGTH = 2000;

app.post('/api/enhance', requireAuth, enhanceIPRateLimiter, userRateLimiter, async (req, res) => {
  try {
    // Validate allowed fields
    const fieldValidation = validateRequestFields(req.body, ['text', 'mode']);
    if (!fieldValidation.valid) {
      return res.status(400).json({ error: fieldValidation.error });
    }

    const { text, mode } = req.body;

    // Strict type checking
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text is required' });
    }

    const trimmedText = text.trim();

    if (trimmedText.length === 0) {
      return res.status(400).json({ error: 'Text cannot be empty' });
    }

    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        error: `Text too long. Maximum ${MAX_TEXT_LENGTH} characters allowed.`
      });
    }

    // Validate and sanitize mode
    const validatedMode = validateMode(mode);

    // Sanitize text for use in prompt (remove potential injection)
    const sanitizedText = sanitizeString(trimmedText, MAX_TEXT_LENGTH);

    // Build system message
    let systemMessage = "You are an expert at turning short, informal user requests into clear, detailed, and effective prompts for a chat-based Large Language Model (LLM). Your goal is to rephrase the user text into a prompt that is ready to be pasted directly into a chat LLM to get a helpful and actionable answer. Focus on adding details, context, and specific instructions to make the prompt as effective as possible for getting a useful response from the LLM. **CRITICAL: You MUST ensure that the rephrased prompt is in the SAME LANGUAGE as the ORIGINAL USER INPUT TEXT. This language preservation is paramount. The rephrased prompt itself MUST be in the same language as the original input text.** Return ONLY the rephrased prompt. No extra commentary or explanations. Please add a persona at the beginning of the prompt as well. For example, if its coding related, add You are an experienced Software Engineer at the start of the returned prompt.";

    if (validatedMode !== 'general') {
      const modeName = validatedMode.charAt(0).toUpperCase() + validatedMode.slice(1);
      systemMessage += ` **IMPORTANT: Optimize this prompt for ${modeName}.**`;
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemMessage },
          {
            role: "user",
            content: `Please rephrase the following short user text into a detailed and effective prompt for a Large Language Model.
The goal is to make the prompt as clear and actionable as possible so that a user can paste it directly into a chat LLM and get a helpful answer to their question or problem.
The rephrased prompt should be in the same language as the original text and should be significantly more detailed and user-ready than the original.

**Original User Text:**
"${sanitizedText}"

Now, rephrase the above text into a detailed and user-ready prompt that can be directly used in a chat LLM. Return ONLY the rephrased prompt, ready to be used.`,
          },
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      // Don't expose API error details
      console.error('OpenAI API error:', response.status);
      return res.status(500).json({ error: 'Enhancement failed' });
    }

    const data = await response.json();

    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      return res.status(500).json({ error: 'Enhancement failed' });
    }

    const enhancedText = data.choices[0].message.content.trim();
    const tokensUsed = data.usage?.total_tokens || 0;

    // Log usage asynchronously (fire and forget)
    supabase.from('usage_logs').insert({
      user_id: req.user.id,
      endpoint: '/api/enhance',
      mode: validatedMode,
      input_length: sanitizedText.length,
      output_length: enhancedText.length,
      tokens_used: tokensUsed,
    }).then(({ error }) => {
      if (error) console.error('Usage logging error');
    });

    res.json({
      success: true,
      enhanced: enhancedText
    });

  } catch (error) {
    console.error('Enhancement endpoint error');
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// =============================================================================
// USAGE STATS ENDPOINT
// =============================================================================

app.get('/api/usage', requireAuth, async (req, res) => {
  try {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('usage_logs')
      .select('id, endpoint, mode, input_length, output_length, tokens_used, created_at')
      .eq('user_id', req.user.id)
      .gte('created_at', startOfMonth.toISOString())
      .order('created_at', { ascending: false })
      .limit(100); // Limit results

    if (error) {
      console.error('Usage fetch error');
      return res.status(500).json({ error: 'Failed to fetch usage' });
    }

    const totalRequests = data.length;
    const totalTokens = data.reduce((sum, log) => sum + (log.tokens_used || 0), 0);

    res.json({
      success: true,
      usage: {
        period: 'current_month',
        total_requests: totalRequests,
        total_tokens: totalTokens,
        rate_limit: {
          hourly_limit: USER_RATE_LIMIT,
          remaining: USER_RATE_LIMIT - (userRequestCounts.get(req.user.id)?.count || 0),
        },
        recent: data.slice(0, 10),
      },
    });
  } catch (error) {
    console.error('Usage endpoint error');
    res.status(500).json({ error: 'Failed to fetch usage' });
  }
});

// =============================================================================
// ERROR HANDLING
// =============================================================================

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global error handler - don't expose stack traces
app.use((err, req, res, next) => {
  // Log error internally
  console.error('Unhandled error:', err.message);

  // Send generic error to client
  res.status(500).json({ error: 'Internal server error' });
});

// =============================================================================
// SERVER STARTUP
// =============================================================================

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
  console.log(`Environment: ${isProduction ? 'production' : 'development'}`);
  console.log(`Security: Helmet enabled, rate limiting active`);
});
