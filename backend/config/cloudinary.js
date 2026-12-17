const { v2: cloudinary } = require('cloudinary');
const fs = require('fs');
const path = require('path');
const env = require('./env');

const isCloudinaryConfigured = Boolean(
  env.cloudinary.cloudName &&
    env.cloudinary.apiKey &&
    env.cloudinary.apiSecret &&
    !env.cloudinary.cloudName.startsWith('your_')
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

/**
 * Upload an image buffer or file to Cloudinary when configured, or persist locally
 * in backend/uploads/ during local development without external credentials.
 */
const uploadImage = async (file, folder = 'ecotrack') => {
  if (!file) return '';

  if (isCloudinaryConfigured) {
    const b64 = Buffer.from(file.buffer).toString('base64');
    const dataURI = `data:${file.mimetype};base64,${b64}`;
    const result = await cloudinary.uploader.upload(dataURI, {
      folder,
      resource_type: 'image',
    });
    return result.secure_url;
  }

  const uploadsDir = path.resolve(__dirname, '../uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
  const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
  const targetPath = path.join(uploadsDir, safeName);
  fs.writeFileSync(targetPath, file.buffer);
  return `/uploads/${safeName}`;
};

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  uploadImage,
};
