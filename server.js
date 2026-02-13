const express = require('express');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Configure multer with Cloudinary storage
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'valentines',
        allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'webm', 'mov', 'avi'],
        resource_type: 'auto'
    },
    filename: (req, file, cb) => {
        const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 500 * 1024 * 1024 // 500MB limit
    }
});

// In-memory store for reveal data (in production, use a database)
const reveals = new Map();

// API Routes

// Handle file upload and create reveal
app.post('/api/upload', upload.single('media'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const { senderName, recipientName, questions } = req.body;
        
        // Parse questions if it's a string
        let parsedQuestions = [];
        if (questions) {
            parsedQuestions = typeof questions === 'string' ? JSON.parse(questions) : questions;
        }

        // Create reveal data object
        const revealId = uuidv4();
        const revealData = {
            id: revealId,
            senderName: senderName || 'Someone Special',
            recipientName: recipientName || 'Love',
            mediaFileName: req.file.filename,
            mediaType: req.file.mimetype.startsWith('video') ? 'video' : 'image',
            mediaPath: req.file.path, // Cloudinary URL
            questions: parsedQuestions,
            createdAt: new Date().toISOString()
        };

        // Store in memory
        reveals.set(revealId, revealData);

        // Generate shareable link
        const shareableLink = `${req.protocol}://${req.get('host')}/reveal.html?id=${revealId}`;

        res.json({
            success: true,
            revealId: revealId,
            shareableLink: shareableLink
        });

    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'Failed to upload file' });
    }
});

// Get reveal data by ID
app.get('/api/reveal/:id', (req, res) => {
    const { id } = req.params;
    const reveal = reveals.get(id);

    if (!reveal) {
        return res.status(404).json({ error: 'Reveal not found' });
    }

    res.json(reveal);
});

// Serve reveal.html for direct reveal URL
app.get('/reveal', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'reveal.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`💕 Valentine's Server running on http://localhost:${PORT}`);
    console.log(`📝 Upload page: http://localhost:${PORT}/`);
});
