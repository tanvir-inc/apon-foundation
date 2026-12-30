import { createHash } from 'node:crypto';
import { sql } from './_lib/db.js';
import { validEmail } from './_lib/auth.js';
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD
  }
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const { name, email, subject, message, website, turnstileToken } = req.body || {};
if (website) {
  return res.status(200).json({
    success: true,
    message: 'Your message has been received.'
  });
}
    if (!turnstileToken) {
  return res.status(400).json({
    error: 'Please complete the security verification.'
  });
}

const verificationResponse = await fetch(
  'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY,
      response: turnstileToken
    })
  }
);

const verificationResult = await verificationResponse.json();

if (!verificationResult.success) {
  return res.status(403).json({
    error: 'Security verification failed. Please try again.'
  });
}
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanSubject = String(subject || '').trim();
    const cleanMessage = String(message || '').trim();

    if (!cleanName || !cleanEmail || !cleanSubject || !cleanMessage) {
      return res.status(400).json({ error: 'Please fill in all fields.' });
    }

    if (!validEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email.' });
    }

    if (
      cleanName.length > 100 ||
      cleanEmail.length > 254 ||
      cleanSubject.length > 200 ||
      cleanMessage.length > 5000
    ) {
      return res.status(400).json({ error: 'One or more fields are too long.' });
    }

// Limit each visitor to 5 submissions every 15 minutes.
const forwardedFor = req.headers['x-forwarded-for'];
const clientIp = (
  Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor || ''
).split(',')[0].trim();

if (!clientIp) {
  return res.status(503).json({
    error: 'Unable to verify your connection. Please try again.'
  });
}

const ipHash = createHash('sha256').update(clientIp).digest('hex');

const [limit] = await sql`
  INSERT INTO contact_rate_limits (ip_hash, window_started_at, request_count)
  VALUES (${ipHash}, now(), 1)
  ON CONFLICT (ip_hash) DO UPDATE SET
    request_count = CASE
      WHEN contact_rate_limits.window_started_at <= now() - interval '15 minutes'
      THEN 1
      ELSE contact_rate_limits.request_count + 1
    END,
    window_started_at = CASE
      WHEN contact_rate_limits.window_started_at <= now() - interval '15 minutes'
      THEN now()
      ELSE contact_rate_limits.window_started_at
    END
  RETURNING request_count
`;

if (limit.request_count > 5) {
  return res.status(429).json({
    error: 'Too many messages. Please try again in 15 minutes.'
  });
}
    
    // Save the message in Neon first.
    await sql`
      INSERT INTO messages (name, email, subject, message)
      VALUES (${cleanName}, ${cleanEmail}, ${cleanSubject}, ${cleanMessage})
    `;

    // Send the email notification.
    try {
      await transporter.sendMail({
        from: process.env.GMAIL_USER,
        to: process.env.CONTACT_TO,
        replyTo: cleanEmail,
        subject: `APON Website: ${cleanSubject}`,
        text: `New contact form submission

Name: ${cleanName}
Email: ${cleanEmail}
Subject: ${cleanSubject}

Message:
${cleanMessage}`
      });
    } catch (emailError) {
      console.error('Email notification failed:', emailError);
    }

    return res.status(201).json({
      success: true,
      message: 'Your message has been received.'
    });
  } catch (error) {
    console.error('Contact form error:', error);
    return res.status(500).json({
      error: 'Unable to send your message. Please try again.'
    });
  }
}
