import React, { useState, useEffect, useCallback } from 'react';
import { getImageUrl } from '../utils/imageUrl';

const ImageModal = ({ foodId, images, onClose, onDeleteImage, readOnly = true }) => {
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [loadedUrl, setLoadedUrl] = useState(null);
    const [failedUrls, setFailedUrls] = useState({});

    const safeIndex = images && images.length > 0 ? Math.min(selectedIndex, images.length - 1) : 0;
    const currentRawUrl = images && images.length > 0 ? images[safeIndex] : '';
    const currentImageUrl = getImageUrl(currentRawUrl);
    const isFailed = Boolean(failedUrls[currentImageUrl]);
    const isLoaded = loadedUrl === currentImageUrl;

    const handleNext = useCallback(() => {
        if (!images || images.length === 0) return;
        setSelectedIndex((prev) => (prev + 1) % images.length);
    }, [images]);

    const handlePrev = useCallback(() => {
        if (!images || images.length === 0) return;
        setSelectedIndex((prev) => (prev - 1 + images.length) % images.length);
    }, [images]);

    // Keyboard Navigation
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'ArrowRight') handleNext();
            if (e.key === 'ArrowLeft') handlePrev();
            if (e.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleNext, handlePrev, onClose]);

    if (!images || images.length === 0) return null;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <button className="close-modal-btn" onClick={onClose}>&times;</button>

            <div className="modal-content" onClick={(e) => e.stopPropagation()}>

                {/* Main View Area */}
                <div className="modal-main-view">
                    {!readOnly && onDeleteImage && foodId && (
                        <button
                            type="button"
                            className="danger modal-delete-btn"
                            onClick={() => onDeleteImage(foodId, currentRawUrl)}
                        >
                            Delete Photo
                        </button>
                    )}

                    {/* Prev Button */}
                    <button className="nav-btn prev" onClick={handlePrev}>&#10094;</button>

                    <div className="modal-main-image-container">
                        {isFailed ? (
                            <div className="image-fallback">Image Unavailable</div>
                        ) : (
                            <>
                                <img
                                    key={currentImageUrl}
                                    src={currentImageUrl}
                                    alt="Selected View"
                                    className={`main-img ${isLoaded ? 'loaded' : 'loading'}`}
                                    onLoad={() => setLoadedUrl(currentImageUrl)}
                                    onError={() =>
                                        setFailedUrls((prev) => ({ ...prev, [currentImageUrl]: true }))
                                    }
                                />
                                {!isLoaded && <div className="loader"></div>}
                            </>
                        )}
                    </div>

                    {/* Next Button */}
                    <button className="nav-btn next" onClick={handleNext}>&#10095;</button>
                </div>

                {/* Thumbnail sidebar */}
                <div className="modal-thumbnails">
                    {images.map((img, idx) => {
                        const thumbUrl = getImageUrl(img);
                        return (
                            <div
                                key={`${img}-${idx}`}
                                className={`thumbnail ${safeIndex === idx ? 'active' : ''}`}
                                onClick={() => setSelectedIndex(idx)}
                            >
                                <img
                                    src={thumbUrl}
                                    alt={`Thumbnail ${idx + 1}`}
                                />
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default ImageModal;
