import { sql } from '../_lib/db.js';
import { getUser } from '../_lib/auth.js';
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '3mb'
    }
  }
};

const MAX_SIZE = 2 * 1024 * 1024;

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '3mb'
    }
  }
};

function validImage(buffer, mime) {
  if (mime === 'image/jpeg') {
    return buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
  }

  if (mime === 'image/png') {
    return buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );
  }

  if (mime === 'image/webp') {
    return buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
  }

  return false;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');

  const user = await getUser(req);

  if (!user) {
    return res.status(401).json({ error: 'Not logged in.' });
  }

  try {
    if (req.method === 'GET') {
      const rows = await sql`
        SELECT profile_picture_data, profile_picture_mime
        FROM users
        WHERE id = ${user.id}
      `;

      return res.json({
        image: rows[0]?.profile_picture_data || null,
        mime: rows[0]?.profile_picture_mime || null
      });
    }

    if (req.method === 'POST') {
      const image = req.body?.image;

      if (typeof image !== 'string') {
        return res.status(400).json({ error: 'Please select an image.' });
      }

      const match = image.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/
      );

      if (!match) {
        return res.status(400).json({
          error: 'Only JPG, PNG and WebP images are supported.'
        });
      }

      const mime = match[1];
      const encoded = match[2];
      const buffer = Buffer.from(encoded, 'base64');

      if (
        !buffer.length ||
        buffer.length > MAX_SIZE ||
        buffer.toString('base64') !== encoded
      ) {
        return res.status(400).json({
          error: 'Image must be smaller than 2 MB.'
        });
      }

      if (!validImage(buffer, mime)) {
        return res.status(400).json({
          error: 'The selected file is not a valid image.'
        });
      }

      await sql`
        UPDATE users
        SET
          profile_picture_data = ${encoded},
          profile_picture_mime = ${mime}
        WHERE id = ${user.id}
      `;

      return res.json({ message: 'Profile picture uploaded successfully.' });
    }

    if (req.method === 'DELETE') {
      await sql`
        UPDATE users
        SET
          profile_picture_data = NULL,
          profile_picture_mime = NULL
        WHERE id = ${user.id}
      `;

      return res.json({ message: 'Profile picture removed successfully.' });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed.' });

  } catch (err) {
    console.error('Profile picture error:', err);
    return res.status(500).json({
      error: 'Could not process your profile picture. Please try again.'
    });
  }
}
