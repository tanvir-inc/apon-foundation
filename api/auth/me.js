import { sql } from '../_lib/db.js';
import { getUser } from '../_lib/auth.js';

const PROFILE_FIELDS = `
  id, name, email, role, created_at,
  date_of_birth, gender, blood_group, nationality, religion,
  phone, present_address, permanent_address, education,
  occupation, emergency_contact_name, emergency_contact_phone,
  profile_picture_url
`;

export default async function handler(req, res) {
  const user = await getUser(req);

  if (!user) {
    return req.method === 'GET'
      ? res.json({ user: null })
      : res.status(401).json({ error: 'Not logged in.' });
  }

  try {
    if (req.method === 'GET') {
      const rows = await sql`
  SELECT
    id, name, email, role, created_at,
    date_of_birth, gender, blood_group, nationality, religion,
    phone, present_address, permanent_address, education,
    occupation, emergency_contact_name, emergency_contact_phone,
    profile_picture_url
  FROM users
  WHERE id = ${user.id}
`;
      return res.json({ user: rows[0] });
    }

    if (req.method === 'PATCH') {
      const body = req.body || {};

      const name = String(body.name || '').trim();
      const dateOfBirth = String(body.date_of_birth || '').trim();
      const gender = String(body.gender || '').trim();
      const bloodGroup = String(body.blood_group || '').trim();
      const nationality = String(body.nationality || '').trim();
      const religion = String(body.religion || '').trim();
      const phone = String(body.phone || '').trim();
      const presentAddress = String(body.present_address || '').trim();
      const education = String(body.education || '').trim();

      if (!name || !dateOfBirth || !gender || !bloodGroup ||
          !nationality || !religion || !phone ||
          !presentAddress || !education) {
        return res.status(400).json({
          error: 'Please complete all required profile fields.'
        });
      }

      // Validate Bangladeshi mobile number
if (!/^01[3-9]\d{8}$/.test(phone)) {
  return res.status(400).json({
    error: 'Enter a valid 11-digit Bangladeshi phone number.'
  });
}

// Only Male and Female are accepted
if (!['Male', 'Female'].includes(gender)) {
  return res.status(400).json({
    error: 'Gender must be Male or Female.'
  });
}

// Validate date format and actual calendar date
const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);

if (!dateMatch) {
  return res.status(400).json({
    error: 'Enter a valid date of birth.'
  });
}

const year = Number(dateMatch[1]);
const month = Number(dateMatch[2]);
const day = Number(dateMatch[3]);
const dob = new Date(Date.UTC(year, month - 1, day));

if (
  dob.getUTCFullYear() !== year ||
  dob.getUTCMonth() !== month - 1 ||
  dob.getUTCDate() !== day ||
  dateOfBirth > new Date().toISOString().slice(0, 10)
) {
  return res.status(400).json({
    error: 'Invalid date of birth.'
  });
}

      const optional = (value) => String(value || '').trim() || null;

      const rows = await sql`
        UPDATE users SET
          name = ${name},
          date_of_birth = ${dateOfBirth},
          gender = ${gender},
          blood_group = ${bloodGroup},
          nationality = ${nationality},
          religion = ${religion},
          phone = ${phone},
          present_address = ${presentAddress},
          permanent_address = ${optional(body.permanent_address)},
          education = ${education},
          occupation = ${optional(body.occupation)},
          emergency_contact_name = ${optional(body.emergency_contact_name)},
          emergency_contact_phone = ${optional(body.emergency_contact_phone)}
        WHERE id = ${user.id}
        RETURNING id, name, email, role, created_at,
          date_of_birth, gender, blood_group, nationality, religion,
          phone, present_address, permanent_address, education,
          occupation, emergency_contact_name, emergency_contact_phone,
          profile_picture_url
      `;

      return res.json({ user: rows[0] });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: 'Could not load or save your profile. Please try again.'
    });
  }
}
