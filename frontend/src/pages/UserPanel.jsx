import React, { useState, useEffect, useCallback } from 'react';
import FoodList from '../components/FoodList';
import ImageModal from '../components/ImageModal';
import { Link } from 'react-router-dom';
import { API_URL } from '../utils/imageUrl';

const LIKED_STORAGE_KEY = 'likedFoods';

const getStoredLikes = () => {
    try {
        return JSON.parse(localStorage.getItem(LIKED_STORAGE_KEY) || '[]');
    } catch {
        return [];
    }
};

const UserPanel = () => {
    const [foods, setFoods] = useState([]);
    const [selectedFood, setSelectedFood] = useState(null);
    const [likedIds, setLikedIds] = useState(getStoredLikes);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchFoods = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${API_URL}/api/foods`);
            if (!response.ok) throw new Error('Failed to load menu');
            const data = await response.json();
            setFoods(data);
        } catch (err) {
            console.error('Error fetching foods:', err);
            setError('Could not load dishes. If the server is waking up on Render, please retry in a moment.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        fetch(`${API_URL}/api/foods`)
            .then((res) => {
                if (!res.ok) throw new Error('Failed to load menu');
                return res.json();
            })
            .then((data) => {
                if (active) {
                    setFoods(data);
                    setLoading(false);
                }
            })
            .catch((err) => {
                console.error('Error fetching foods:', err);
                if (active) {
                    setError('Could not load dishes. If the server is waking up on Render, please retry in a moment.');
                    setLoading(false);
                }
            });
        return () => {
            active = false;
        };
    }, []);

    const handleToggleLike = async (foodId) => {
        const alreadyLiked = likedIds.includes(foodId);
        const action = alreadyLiked ? 'unlike' : 'like';

        const nextLikedIds = alreadyLiked
            ? likedIds.filter((id) => id !== foodId)
            : [...likedIds, foodId];
        setLikedIds(nextLikedIds);
        localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(nextLikedIds));

        setFoods((prev) =>
            prev.map((food) =>
                food._id === foodId
                    ? { ...food, likes: Math.max(0, (food.likes || 0) + (alreadyLiked ? -1 : 1)) }
                    : food
            )
        );

        try {
            const response = await fetch(`${API_URL}/api/foods/${foodId}/like`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });
            if (response.ok) {
                const updated = await response.json();
                setFoods((prev) => prev.map((f) => (f._id === foodId ? updated : f)));
            }
        } catch (err) {
            console.error('Error updating like:', err);
        }
    };

    return (
        <div className="app-container" style={{ display: 'block', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <p>Welcome! Browse our exquisite selection.</p>
                <Link to="/admin" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Admin Login</Link>
            </div>

            {error && (
                <div className="status-banner error">
                    <span>{error}</span>
                    <button className="secondary" onClick={fetchFoods}>Retry</button>
                </div>
            )}

            {loading ? (
                <p style={{ color: 'var(--text-secondary)' }}>Loading menu...</p>
            ) : (
                <FoodList
                    foods={foods}
                    onView={(food) => setSelectedFood(food)}
                    onToggleLike={handleToggleLike}
                    likedIds={likedIds}
                    readOnly={true}
                />
            )}

            {selectedFood && (
                <ImageModal
                    images={selectedFood.images}
                    onClose={() => setSelectedFood(null)}
                    readOnly={true}
                />
            )}
        </div>
    );
};

export default UserPanel;
