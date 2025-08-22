const express = require('express');
const cors = require('cors');
const { Resend } = require('resend');

const app = express();
const port = process.env.PORT || 3000;

// Initialize Resend with your API key
const resend = new Resend('re_AwkgPTQx_Jet5SDqLMTWoi8WmqyhR4rof');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Serve static files from current directory

// Email confirmation endpoint
app.post('/api/send-confirmation-email', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

         // Send confirmation email using Resend
     // PRODUCTION MODE: Using your verified domain clarq.ca
           const { data, error } = await resend.emails.send({
        from: 'info@clarq.ca',
        to: [email],
      subject: 'Welcome to Clarq - You\'re on the waitlist!',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Welcome to Clarq</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f9f9f9;
            }
            .container {
              background-color: white;
              padding: 40px;
              border-radius: 8px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
            }
            .logo {
              font-size: 32px;
              font-weight: bold;
              color: #000;
              margin-bottom: 10px;
            }
            .subtitle {
              color: #666;
              font-size: 16px;
            }
            .content {
              margin-bottom: 30px;
            }
            .footer {
              text-align: center;
              color: #666;
              font-size: 14px;
              border-top: 1px solid #eee;
              padding-top: 20px;
            }
            .highlight {
              background-color: #f8f9fa;
              padding: 20px;
              border-radius: 6px;
              border-left: 4px solid #007bff;
              margin: 20px 0;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">clarq</div>
              <div class="subtitle">Revolutionize the way you prompt</div>
            </div>
            
            <div class="content">
              <h2>Welcome to the Clarq waitlist!</h2>
              
              <p>Hi there,</p>
              
              <p>Thank you for signing up for Clarq! We're excited to have you join our community of early adopters who are ready to revolutionize the way they interact with AI.</p>
              
              <div class="highlight">
                <strong>What's next?</strong><br>
                We'll keep you updated on our progress and notify you as soon as Clarq is ready for you to try. You'll be among the first to experience our innovative prompting platform.
              </div>
              
                             <p>In the meantime, feel free to reach out to us at <a href="mailto:info@clarq.ca">info@clarq.ca</a> if you have any questions.</p>
              
              <p>Best regards,<br>The Clarq Team</p>
            </div>
            
            <div class="footer">
              <p>Based in Toronto</p>
              <p>© 2024 Clarq. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Welcome to Clarq - You're on the waitlist!

Hi there,

Thank you for signing up for Clarq! We're excited to have you join our community of early adopters who are ready to revolutionize the way they interact with AI.

What's next?
We'll keep you updated on our progress and notify you as soon as Clarq is ready for you to try. You'll be among the first to experience our innovative prompting platform.

In the meantime, feel free to reach out to us at info@clarq.ca if you have any questions.

Best regards,
The Clarq Team

Based in Toronto
© 2024 Clarq. All rights reserved.
      `
    });

         if (error) {
       console.error('Resend error:', error);
       return res.status(500).json({ error: 'Failed to send email' });
     }

         console.log('Email sent successfully:', data);
     res.json({ success: true, message: 'Confirmation email sent successfully!' });

  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Clarq email server is running' });
});

app.listen(port, () => {
  console.log(`Clarq email server running on port ${port}`);
});
