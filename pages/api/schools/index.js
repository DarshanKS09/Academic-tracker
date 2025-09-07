import formidable from 'formidable';
import fs from 'fs';
import path from 'path';
import pool from '../../../lib/db';

export const config = {
  api: {
    bodyParser: false,
  },
};

// Ensure the directory exists
const ensureDirExists = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const [rows] = await pool.execute('SELECT * FROM schools ORDER BY id DESC');
      res.status(200).json(rows);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Failed to fetch schools' });
    }
  } else if (req.method === 'POST') {
    try {
      const form = formidable({
        uploadDir: './public/schoolImages',
        keepExtensions: true,
        maxFileSize: 5 * 1024 * 1024, // 5MB
      });

      // Ensure the upload directory exists
      ensureDirExists('./public/schoolImages');

      const [fields, files] = await form.parse(req);
      
      const { name, address, city, state, contact, email_id } = fields;
      
      // Validate required fields
      if (!name || !address || !city || !state || !contact || !email_id) {
        return res.status(400).json({ error: 'All fields are required' });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email_id[0])) {
        return res.status(400).json({ error: 'Invalid email format' });
      }

      // Validate phone number (10 digits)
      const phoneRegex = /^\d{10}$/;
      if (!phoneRegex.test(contact[0])) {
        return res.status(400).json({ error: 'Contact must be exactly 10 digits' });
      }

      let imagePath = null;
      
      // Handle file upload
      if (files.image && files.image[0]) {
        const file = files.image[0];
        const fileName = `${Date.now()}_${file.originalFilename}`;
        const newPath = path.join('./public/schoolImages', fileName);
        
        // Move file to final location
        fs.renameSync(file.filepath, newPath);
        imagePath = `/schoolImages/${fileName}`;
      }

      // Insert into database
      const [result] = await pool.execute(
        'INSERT INTO schools (name, address, city, state, contact, image, email_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [name[0], address[0], city[0], state[0], contact[0], imagePath, email_id[0]]
      );

      res.status(201).json({ 
        message: 'School added successfully', 
        id: result.insertId 
      });
    } catch (error) {
      console.error('Error adding school:', error);
      res.status(500).json({ error: 'Failed to add school' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

