
import { createHash } from 'node:crypto';
import { sql } from '../_lib/db.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).send('Method not allowed.');
  }

  try {
    const token = String(req.query.token || '');

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return res.redirect(302, '/login.html?error=verification');
    }

    const tokenHash = createHash('sha256')
      .update(token)
      .digest('hex');

    const rows = await sql`
      UPDATE users
      SET
        email_verified = true,
        verification_token_hash = NULL,
        verification_expires_at = NULL
      WHERE verification_token_hash = ${tokenHash}
        AND verification_expires_at > now()
        AND email_verified = false
      RETURNING id
    `;

    if (!rows.length) {
      return res.redirect(302, '/login.html?error=verification');
    }

    return res.redirect(302, '/login.html?verified=1');

  } catch (err) {
    console.error('Email verification error:', err);
    return res.redirect(302, '/login.html?error=verification');
  }
}
