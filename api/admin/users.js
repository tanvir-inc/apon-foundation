import bcrypt from 'bcryptjs';
import { sql } from '../_lib/db.js';
import { requireAdmin, validEmail, ROLES } from '../_lib/auth.js';

export default async function handler(req, res) {
  const me = await requireAdmin(req, res);
  if (!me) return;

  const isSuperAdmin = me.role === 'super_admin';

  try {
    
if (req.method === 'GET') {
  let users;
  if (isSuperAdmin) {
    users = await sql`
      SELECT
        id, name, email, role, created_at,
        email_verified,
        date_of_birth, gender, blood_group,
        nationality, religion, phone,
        present_address, permanent_address,
        education, occupation,
        emergency_contact_name, emergency_contact_phone,
        profile_picture_url,
        profile_picture_data,
        profile_picture_mime,
        (password_hash IS NOT NULL) AS has_password,
        (google_id IS NOT NULL) AS has_google
      FROM users
      ORDER BY created_at DESC
    `;
  } else {
    users = await sql`
      SELECT
        id, name, email, role, created_at,
        (password_hash IS NOT NULL) AS has_password,
        (google_id IS NOT NULL) AS has_google
      FROM users
      ORDER BY created_at DESC
    `;
  }

  return res.json({ users, meId: me.id, myRole: me.role });
}


    if (req.method === 'POST') {
      const { name = '', email = '', password = '', role = 'user' } = req.body || {};
      const e = String(email).trim().toLowerCase();

      if (!String(name).trim()) return res.status(400).json({ error: 'Enter a name.' });
      if (!validEmail(e)) return res.status(400).json({ error: 'Enter a valid email address.' });
      if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
      if (!ROLES.includes(role)) return res.status(400).json({ error: 'Unknown role.' });
      if (role === 'super_admin' && !isSuperAdmin) {
        return res.status(403).json({ error: 'Only a Super Admin can create another Super Admin.' });
      }

      const hash = await bcrypt.hash(password, 10);
      const rows = await sql`
        INSERT INTO users (name, email, password_hash, role)
        VALUES (${String(name).trim()}, ${e}, ${hash}, ${role})
        ON CONFLICT (email) DO NOTHING
        RETURNING id, name, email, role`;

      if (!rows.length) return res.status(409).json({ error: 'That email is already registered.' });
      return res.status(201).json({ user: rows[0] });
    }

    if (req.method === 'PATCH') {
      const { id, name, role, password } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing user id.' });
      if (role && !ROLES.includes(role)) return res.status(400).json({ error: 'Unknown role.' });

      const targetId = Number(id);
      const [target] = await sql`
        SELECT id, role FROM users WHERE id = ${targetId}`;

      if (!target) return res.status(404).json({ error: 'User not found.' });

      if (!isSuperAdmin && target.role === 'super_admin') {
        return res.status(403).json({ error: 'You cannot modify a Super Admin account.' });
      }

      if (!isSuperAdmin && role === 'super_admin') {
        return res.status(403).json({ error: 'Only a Super Admin can assign this role.' });
      }

      if (targetId === me.id && role && role !== 'super_admin') {
        return res.status(400).json({ error: "You can't remove your own Super Admin role." });
      }

      if (target.role === 'super_admin' && role && role !== 'super_admin') {
        const [{ total }] = await sql`
          SELECT COUNT(*)::int AS total FROM users WHERE role = 'super_admin'`;

        if (total <= 1) {
          return res.status(400).json({ error: 'At least one Super Admin must remain.' });
        }
      }

      if (password) {
        if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
        const hash = await bcrypt.hash(String(password), 10);
        await sql`UPDATE users SET password_hash = ${hash} WHERE id = ${targetId}`;
      }

      const rows = await sql`
        UPDATE users
        SET name = COALESCE(${name?.trim() || null}, name),
            role = COALESCE(${role || null}, role)
        WHERE id = ${targetId}
        RETURNING id, name, email, role`;

      return res.json({ user: rows[0] });
    }

    if (req.method === 'DELETE') {
      const id = Number(req.query.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid user id.' });
      if (id === me.id) return res.status(400).json({ error: "You can't delete your own account." });

      const [target] = await sql`
        SELECT id, role FROM users WHERE id = ${id}`;

      if (!target) return res.status(404).json({ error: 'User not found.' });

      if (!isSuperAdmin && target.role === 'super_admin') {
        return res.status(403).json({ error: 'You cannot delete a Super Admin account.' });
      }

      if (target.role === 'super_admin') {
        const [{ total }] = await sql`
          SELECT COUNT(*)::int AS total FROM users WHERE role = 'super_admin'`;

        if (total <= 1) {
          return res.status(400).json({ error: 'At least one Super Admin must remain.' });
        }
      }

      await sql`DELETE FROM users WHERE id = ${id}`;
      return res.json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Something went wrong. Try again.' });
  }
}
