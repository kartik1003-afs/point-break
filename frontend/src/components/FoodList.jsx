import React, { useRef, useState } from 'react';
import { API_URL, getImageUrl } from '../utils/imageUrl';

const FoodList = ({ foods, onDelete, onView, onRefresh, onToggleLike, likedIds = [], readOnly }) => {
    const fileInputRefs = useRef({});
    const [failedImages, setFailedImages] = useState({});
    const [uploadingId, setUploadingId] = useState(null);

    const handleDelete = async (e, id) => {
        e.stopPropagation();
        if (window.confirm('Are you sure you want to remove this exquisite item?')) {
            try {
                const response = await fetch(`${API_URL}/api/foods/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'x-admin-password': localStorage.getItem('adminPassword')
                    }
                });
                if (response.ok) {
                    onDelete(id);
                }
            } catch (error) {
                console.error('Error deleting:', error);
            }
        }
    };

    const handleAddPhotoClick = (e, id) => {
        e.stopPropagation();
        if (fileInputRefs.current[id]) {
            fileInputRefs.current[id].click();
        }
    };

    const handleFileChange = async (e, id) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        const formData = new FormData();
        Array.from(files).forEach((file) => {
            formData.append('images', file);
        });

        setUploadingId(id);
        try {
            const response = await fetch(`${API_URL}/api/foods/${id}/images`, {
                method: 'POST',
                headers: {
                    'x-admin-password': localStorage.getItem('adminPassword')
                },
                body: formData,
            });

            if (response.ok) {
                alert('Photos added successfully! ✨');
                onRefresh();
            } else {
                const data = await response.json().catch(() => ({}));
                alert(`Failed to upload photos: ${data.message || data.error || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Error uploading:', error);
            alert('Error uploading photos.');
        } finally {
            setUploadingId(null);
            e.target.value = null;
        }
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    return (
        <div>
            <h2 style={{ borderColor: 'var(--accent)' }}>Items</h2>
            {foods.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    The menu is currently empty. Begin your curation...
                </p>
            ) : (
                <div className="food-grid">
                    {foods.map((food) => {
                        const firstRawImage = food.images && food.images.length > 0 ? food.images[0] : '';
                        const firstImageUrl = getImageUrl(firstRawImage);
                        const imageKey = `${food._id}-${firstImageUrl}`;
                        const hasValidImage = Boolean(firstImageUrl) && !failedImages[imageKey];
                        const isLiked = likedIds.includes(food._id);

                        return (
                            <div key={food._id} className="food-card">
                                <div className="card-image-container" onClick={() => onView(food)}>
                                    {hasValidImage ? (
                                        <img
                                            src={firstImageUrl}
                                            alt={food.name}
                                            onError={() =>
                                                setFailedImages((prev) => ({ ...prev, [imageKey]: true }))
                                            }
                                        />
                                    ) : (
                                        <div className="image-fallback">
                                            {firstImageUrl ? 'Image Unavailable' : 'No Image'}
                                        </div>
                                    )}

                                    {food.images && food.images.length > 1 && (
                                        <div className="image-count-badge">+{food.images.length - 1}</div>
                                    )}
                                </div>

                                <div className="card-content">
                                    <div className="card-header">
                                        <h3>{food.name}</h3>
                                        {onToggleLike && (
                                            <button
                                                type="button"
                                                className={`like-btn ${isLiked ? 'liked' : ''}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onToggleLike(food._id);
                                                }}
                                                title={isLiked ? 'Unlike dish' : 'Like dish'}
                                            >
                                                <span>{isLiked ? '❤️' : '🤍'}</span>
                                                <span>{food.likes || 0}</span>
                                            </button>
                                        )}
                                    </div>
                                    <div className="food-date">{formatDate(food.createdAt)}</div>

                                    <div className="card-actions">
                                        {!readOnly && (
                                            <button
                                                className="secondary"
                                                disabled={uploadingId === food._id}
                                                onClick={(e) => handleAddPhotoClick(e, food._id)}
                                            >
                                                {uploadingId === food._id ? 'Uploading...' : 'Add Photo'}
                                            </button>
                                        )}
                                        <button className="primary" onClick={() => onView(food)}>
                                            Gallery
                                        </button>
                                        {!readOnly && (
                                            <button className="danger" onClick={(e) => handleDelete(e, food._id)}>
                                                Delete
                                            </button>
                                        )}
                                    </div>

                                    {/* Hidden File Input */}
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/*"
                                        style={{ display: 'none' }}
                                        ref={(el) => (fileInputRefs.current[food._id] = el)}
                                        onChange={(e) => handleFileChange(e, food._id)}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default FoodList;
