const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();
const Food = require('./models/Food');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Static Folder for Images
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}
app.use('/uploads', express.static(uploadsDir));

// Database Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('MongoDB Connected'))
    .catch(err => console.error(err));

const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Cloudinary Config
const cloudConfig = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
};

console.log('--- Cloudinary Config Check ---');
console.log('Cloud Name:', cloudConfig.cloud_name ? '✅ Loaded' : '❌ Missing');
console.log('API Key:', cloudConfig.api_key ? '✅ Loaded' : '❌ Missing');
console.log('API Secret:', cloudConfig.api_secret ? '✅ Loaded' : '❌ Missing');

cloudinary.config(cloudConfig);

// Cloudinary Storage
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'food-app',
        allowed_formats: ['jpg', 'png', 'jpeg', 'webp'],
        transformation: [{ width: 1000, height: 1000, crop: 'limit' }]
    }
});

const upload = multer({ storage: storage });

// Middleware to check for Admin Password
const checkAdmin = (req, res, next) => {
    const adminPassword = req.headers['x-admin-password'];
    const expectedPassword = process.env.password || 'pointbreak';
    if (adminPassword === expectedPassword) {
        next();
    } else {
        res.status(403).json({ message: 'Forbidden: Incorrect Admin Password' });
    }
};

// Extract Cloudinary public_id from a secure_url so we can delete assets cleanly
const extractCloudinaryPublicId = (imageUrl) => {
    if (!imageUrl || !imageUrl.includes('res.cloudinary.com')) return null;
    try {
        const uploadMarker = '/upload/';
        const uploadIndex = imageUrl.indexOf(uploadMarker);
        if (uploadIndex === -1) return null;
        let pathAfterUpload = imageUrl.slice(uploadIndex + uploadMarker.length);
        // Strip optional version segment like v1712345678/
        pathAfterUpload = pathAfterUpload.replace(/^v\d+\//, '');
        // Strip file extension
        return pathAfterUpload.replace(/\.[^/.]+$/, '');
    } catch {
        return null;
    }
};

const destroyCloudinaryImage = async (imageUrl) => {
    const publicId = extractCloudinaryPublicId(imageUrl);
    if (!publicId || !cloudConfig.cloud_name) return;
    try {
        await cloudinary.uploader.destroy(publicId);
    } catch (err) {
        console.warn(`Cloudinary destroy failed for ${publicId}:`, err.message);
    }
};

// Routes

// Health check for Render & diagnostics
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        cloudinaryConfigured: Boolean(cloudConfig.cloud_name && cloudConfig.api_key && cloudConfig.api_secret),
        dbState: mongoose.connection.readyState
    });
});

// GET: All foods
app.get('/api/foods', async (req, res) => {
    try {
        const foods = await Food.find().sort({ createdAt: -1 });
        res.json(foods);
    } catch (err) {
        console.error('SERVER ERROR:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST: Add food
app.post('/api/foods', checkAdmin, upload.array('images', 10), async (req, res) => {
    try {
        const { name } = req.body;

        if (!name || !req.files || req.files.length === 0) {
            return res.status(400).json({ message: 'Name and at least one Image are required' });
        }

        const imageFilenames = req.files.map(file => file.path);

        const newFood = new Food({
            name,
            images: imageFilenames
        });

        const savedFood = await newFood.save();
        res.status(201).json(savedFood);
    } catch (err) {
        console.error('SERVER ERROR:', err);
        res.status(500).json({ error: err.message });
    }
});


// POST: Append images to existing food
app.post('/api/foods/:id/images', checkAdmin, upload.array('images', 10), async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ message: 'No images provided' });
        }

        const food = await Food.findById(req.params.id);
        if (!food) return res.status(404).json({ message: 'Food not found' });

        const newImages = req.files.map(file => file.path);
        food.images.push(...newImages);

        const savedFood = await food.save();
        res.json(savedFood);
    } catch (err) {
        console.error('SERVER ERROR:', err);
        res.status(500).json({ error: err.message });
    }
});

// PATCH: Like or unlike a food item
app.patch('/api/foods/:id/like', async (req, res) => {
    try {
        const { action } = req.body || {};
        const delta = action === 'unlike' ? -1 : 1;

        const food = await Food.findById(req.params.id);
        if (!food) return res.status(404).json({ message: 'Food not found' });

        food.likes = Math.max(0, (food.likes || 0) + delta);
        const savedFood = await food.save();
        res.json(savedFood);
    } catch (err) {
        console.error('SERVER ERROR:', err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE: Remove a single image from a food item
app.delete('/api/foods/:id/images', checkAdmin, async (req, res) => {
    try {
        const { imageUrl } = req.body || {};
        if (!imageUrl) {
            return res.status(400).json({ message: 'imageUrl is required' });
        }

        const food = await Food.findById(req.params.id);
        if (!food) return res.status(404).json({ message: 'Food not found' });

        const imageIndex = food.images.indexOf(imageUrl);
        if (imageIndex === -1) {
            return res.status(404).json({ message: 'Image not found on this food item' });
        }

        food.images.splice(imageIndex, 1);
        const savedFood = await food.save();

        await destroyCloudinaryImage(imageUrl);

        res.json(savedFood);
    } catch (err) {
        console.error('SERVER ERROR:', err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE: Remove food
app.delete('/api/foods/:id', checkAdmin, async (req, res) => {
    try {
        const food = await Food.findById(req.params.id);
        if (!food) return res.status(404).json({ message: 'Food not found' });

        if (Array.isArray(food.images)) {
            await Promise.all(food.images.map(destroyCloudinaryImage));
        }

        await Food.findByIdAndDelete(req.params.id);
        res.json({ message: 'Food deleted' });
    } catch (err) {
        console.error('SERVER ERROR:', err);
        res.status(500).json({ error: err.message });
    }
});

// Global error handler (including Multer / Cloudinary upload errors)
app.use((err, req, res, next) => {
    console.error('UNHANDLED ERROR:', err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({
        message: err.message || 'Internal Server Error'
    });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
