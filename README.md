# Clarq Landing Page

A modern landing page for Clarq with email confirmation functionality using Resend.

## Features

- Beautiful, responsive landing page design
- Email signup form with validation
- Automatic confirmation emails sent via Resend
- Smooth animations and transitions
- Mobile-optimized experience

## Email Confirmation Setup

This project uses Resend to send confirmation emails when users sign up for the waitlist.

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Resend account and API key

### Installation

1. Install dependencies:
```bash
npm install
```

2. The Resend API key is already configured in `server.js`. If you need to change it, update the line:
```javascript
const resend = new Resend('re_AwkgPTQx_Jet5SDqLMTWoi8WmqyhR4rof');
```

3. **Domain Verification**: ✅ `clarq.ca` domain is verified with Resend. Using `info@clarq.ca` as the sender email.

3. Start the server:
```bash
npm start
```

For development with auto-restart:
```bash
npm run dev
```

### How it Works

1. When a user submits their email through the form, the frontend sends a POST request to `/api/send-confirmation-email`
2. The server validates the email and sends a confirmation email using Resend
3. The email is sent from `info@clarq.com` to the user's email address
4. The user receives a beautifully formatted welcome email

### Email Template

The confirmation email includes:
- Clarq branding and styling
- Welcome message
- Information about next steps
- Contact information
- Responsive design for mobile devices

### API Endpoints

- `POST /api/send-confirmation-email` - Sends confirmation email
- `GET /api/health` - Health check endpoint

### File Structure

```
├── index.html          # Main landing page
├── styles.css          # Styling
├── script.js           # Frontend JavaScript
├── server.js           # Node.js server with email functionality
├── package.json        # Dependencies
└── README.md           # This file
```

## Development

The server runs on port 3000 by default. You can change this by setting the `PORT` environment variable.

## Production Deployment

For production deployment:

1. Set up your domain and configure DNS
2. **Domain Verification**: ✅ `clarq.ca` domain is already verified with Resend
3. **Sender Email**: Using `info@clarq.ca` as configured
4. Consider using environment variables for the Resend API key
5. Deploy to your preferred hosting platform (Heroku, Vercel, etc.)

## Security Notes

- The Resend API key is currently hardcoded for simplicity
- In production, use environment variables to store sensitive data
- Consider implementing rate limiting for the email endpoint
- Add proper error handling and logging for production use
