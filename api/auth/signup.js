
import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { sql } from '../_lib/db.js';
import { roleFor, validEmail, appUrl } from '../_lib/auth.js';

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

  let email = '';

  try {
    const {
      name = '',
      email: submittedEmail = '',
      password = '',
      confirmPassword = ''
    } = req.body || {};

    const cleanName = String(name).trim();
    email = String(submittedEmail).trim().toLowerCase();

    if (!cleanName) {
      return res.status(400).json({ error: 'Enter your name.' });
    }

    if (!validEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters.'
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    const existing = await sql`
      SELECT id, email_verified
      FROM users
      WHERE email = ${email}
    `;

    if (existing.length) {
      return res.status(409).json({
        error: existing[0].email_verified
          ? 'An account with this email already exists.'
          : 'An account already exists with this email. Please check your inbox for verification.'
      });
    }

    const hash = await bcrypt.hash(password, 10);
    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const rows = await sql`
      INSERT INTO users (
        name, email, password_hash, role,
        email_verified, verification_token_hash,
        verification_expires_at
      )
      VALUES (
        ${cleanName}, ${email}, ${hash}, ${roleFor(email)},
        false, ${tokenHash}, now() + interval '24 hours'
      )
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `;

    if (!rows.length) {
      return res.status(409).json({
        error: 'An account with this email already exists.'
      });
    }

    const verificationUrl =
      `${appUrl(req)}/api/auth/verify-email?token=${token}`;

    try {
      await transporter.sendMail({
        from: process.env.GMAIL_USER,
        to: email,
        subject: 'Verify your APON Foundation account',
        text: `Hello ${cleanName},

Thank you for registering with APON Foundation.

Please verify your email address by opening this link:

${verificationUrl}

This link expires in 24 hours.

If you did not create this account, you can ignore this email.

APON Foundation`
      });
    } catch (mailError) {
      console.error('Verification email failed:', mailError);

      await sql`
        DELETE FROM users
        WHERE id = ${rows[0].id}
          AND email_verified = false
          AND verification_token_hash = ${tokenHash}
      `;

      return res.status(503).json({
        error: 'We could not send the verification email. Please try again.'
      });
    }

    return res.status(201).json({
      message: 'Account created. Please check your email to verify your account.'
    });

  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({
      error: 'Could not create your account. Please try again.'
    });
  }
}
