
import { sql } from './_lib/db.js';
import { validEmail } from './_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const { name, email, subject, message } = req.body || {};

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

    await sql`
      INSERT INTO messages (name, email, subject, message)
      VALUES (${cleanName}, ${cleanEmail}, ${cleanSubject}, ${cleanMessage})
    `;

    return res.status(201).json({
      success: true,
      message: 'Your message has been received.'
    });
  } catch (error) {
    console.error('Contact form error:', error);
    return res.status(500).json({ error: 'Unable to send your message. Please try again.' });
  }
}
