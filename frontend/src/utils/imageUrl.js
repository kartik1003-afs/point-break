export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

/**
 * Normalizes an image reference from MongoDB into a loadable URL.
 * Supports full Cloudinary URLs, legacy /uploads paths, and bare filenames.
 */
export function getImageUrl(imagePath) {
    if (!imagePath || typeof imagePath !== 'string') return '';

    const trimmed = imagePath.trim();
    if (!trimmed) return '';

    if (trimmed.startsWith('https://') || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
        return trimmed;
    }

    if (trimmed.startsWith('http://')) {
        // Avoid mixed-content blocking on HTTPS deployments like Render
        return trimmed.replace(/^http:\/\//i, 'https://');
    }

    if (trimmed.startsWith('/uploads/')) {
        return `${API_URL}${trimmed}`;
    }

    if (trimmed.startsWith('uploads/')) {
        return `${API_URL}/${trimmed}`;
    }

    return `${API_URL}/uploads/${trimmed.replace(/^\/+/, '')}`;
}
