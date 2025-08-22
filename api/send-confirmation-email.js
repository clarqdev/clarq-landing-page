import { Resend } from 'resend';

const resend = new Resend('re_AwkgPTQx_Jet5SDqLMTWoi8WmqyhR4rof');

// Email template (minified) - identical to server.js
const emailTemplate = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Welcome to Clarq</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#000;margin:0;padding:0;background:#fff;font-size:16px;font-weight:400}.container{background:#fff;padding:0;margin:0 auto;max-width:600px}.content{padding:20px 0;margin:0}.content p{margin:0 0 16px;font-size:16px;line-height:1.6;color:#000}.content p:last-of-type{margin-bottom:0}.signature{margin-top:24px}.signature p{margin:0 0 4px;font-size:16px;line-height:1.6;color:#000}.footer{margin-top:40px;padding-top:20px;border-top:1px solid #e0e0e0;font-size:14px;color:#666;line-height:1.4}.footer p{margin:0 0 8px}a{color:#000;text-decoration:underline}</style></head><body><div class="container"><div class="content"><p>Hey there, welcome to the <b>clarq</b> waitlist!</p><p>Thank you for signing up! We're excited to have you join our community of early adopters. We'll notify you as soon as clarq is ready for you to try :)</p><p>In the meantime, stay tuned for more updates at <a href="https://www.instagram.com/justincgg/">@justin.cgg</a></p><div class="signature"><p>Best,</p><p>Justin and Jason</p><p><a href="https://www.clarq.ca">clarq.ca</a></p></div></div><div class="footer"><p>Based in Toronto</p><p>© 2025 clarq. All rights reserved.</p></div></div></body></html>`;

// Plain text email template - identical to server.js
const textTemplate = `Welcome to Clarq - You're on the waitlist!

Hi there,

Thank you for signing up for Clarq! We're excited to have you join our community of early adopters who are ready to revolutionize the way they interact with AI.

What's next?
We'll keep you updated on our progress and notify you as soon as Clarq is ready for you to try. You'll be among the first to experience our innovative prompting platform.

In the meantime, feel free to reach out to us at info@clarq.ca if you have any questions.

Best regards,
The Clarq Team

Based in Toronto
© 2025 Clarq. All rights reserved.`;

// Email validation regex
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email } = req.body;

    if (!email || !emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const { data, error } = await resend.emails.send({
      from: 'clarq <info@clarq.ca>',
      to: [email],
      subject: 'clarq waitlist - you\'re in!',
      html: emailTemplate,
      text: textTemplate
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
}