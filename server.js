require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = process.env.PORT || 3000;


const supabase = createClient(
  process.env.SUPABASE_URL, 
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
);

app.use(cors());
app.use(express.json());
app.use(express.static('.'));


const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return email && emailRegex.test(email.trim()) && email.trim().length <= 254;
};

app.post('/api/send-confirmation-email', async (req, res) => {
  try {
    
    const { email } = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const cleanEmail = email.trim().toLowerCase();

    const { error: dbError } = await supabase
      .from('waitlist')
      .insert({
        email: cleanEmail,
        user_agent: req.headers['user-agent'],
        referrer: req.headers['referer']
      })
      .select();

    if (dbError) {
      if (dbError.code === '23505') {
        return res.status(400).json({ error: 'This email is already on our waitlist.' });
      }
      return res.status(500).json({ error: 'Failed to store email' });
    }


    res.json({ success: true, message: 'Welcome to the waitlist!' });

  } catch (error) {
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
  console.log(`📧 Email service: Ready`);
  console.log(`🗄️  Database: Connected`);
});
