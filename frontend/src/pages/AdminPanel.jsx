import React, { useState, useEffect, useCallback } from 'react';
import AddFood from '../components/AddFood';
import FoodList from '../components/FoodList';
import ImageModal from '../components/ImageModal';
import { useNavigate } from 'react-router-dom';
import { API_URL } from '../utils/imageUrl';

const LIKED_STORAGE_KEY = 'likedFoods';

const getStoredLikes = () => {
    try {
        return JSON.parse(localStorage.getItem(LIKED_STORAGE_KEY) || '[]');
    } catch {
        return [];
    }
};

const AdminPanel = () => {
    const [foods, setFoods] = useState([]);
    const [selectedFood, setSelectedFood] = useState(null);
    const [likedIds, setLikedIds] = useState(getStoredLikes);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const password = localStorage.getItem('adminPassword');
        if (password !== 'pointbreak') {
            navigate('/admin');
        }
    }, [navigate]);

    const fetchFoods = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${API_URL}/api/foods`);
            if (!response.ok) throw new Error('Failed to load dishes');
            const data = await response.json();
            setFoods(data);
        } catch (err) {
            console.error('Error fetching foods:', err);
            setError('Could not load dishes. Please check the backend connection.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        fetch(`${API_URL}/api/foods`)
            .then((res) => {
                if (!res.ok) throw new Error('Failed to load dishes');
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
                    setError('Could not load dishes. Please check the backend connection.');
                    setLoading(false);
                }
            });
        return () => {
            active = false;
        };
    }, []);

    const handleFoodAdded = () => {
        fetchFoods();
    };

    const handleFoodDeleted = (id) => {
        setFoods((prev) => prev.filter((food) => food._id !== id));
        if (selectedFood && selectedFood._id === id) {
            setSelectedFood(null);
        }
    };

    const handleDeleteImage = async (foodId, imageUrl) => {
        if (!window.confirm('Delete this photo from the dish gallery?')) return;

        try {
            const response = await fetch(`${API_URL}/api/foods/${foodId}/images`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-password': localStorage.getItem('adminPassword')
                },
                body: JSON.stringify({ imageUrl })
            });

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                alert(`Failed to delete photo: ${data.message || 'Unknown error'}`);
                return;
            }

            const updatedFood = await response.json();
            setFoods((prev) => prev.map((f) => (f._id === foodId ? updatedFood : f)));
            if (updatedFood.images.length === 0) {
                setSelectedFood(null);
            } else {
                setSelectedFood(updatedFood);
            }
        } catch (err) {
            console.error('Error deleting photo:', err);
            alert('Error deleting photo.');
        }
    };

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

    const handleLogout = () => {
        localStorage.removeItem('adminPassword');
        navigate('/');
    };

    return (
        <div className="app-container">
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h1>Home</h1>
                <button onClick={handleLogout} className="secondary">Logout</button>
            </div>

            {error && (
                <div className="status-banner error" style={{ gridColumn: '1 / -1' }}>
                    <span>{error}</span>
                    <button className="secondary" onClick={fetchFoods}>Retry</button>
                </div>
            )}

            {/* Left Side: Add Form */}
            <AddFood onFoodAdded={handleFoodAdded} />

            {/* Right Side: List */}
            {loading ? (
                <p style={{ color: 'var(--text-secondary)' }}>Loading dishes...</p>
            ) : (
                <FoodList
                    foods={foods}
                    onDelete={handleFoodDeleted}
                    onView={(food) => setSelectedFood(food)}
                    onRefresh={fetchFoods}
                    onToggleLike={handleToggleLike}
                    likedIds={likedIds}
                    readOnly={false}
                />
            )}

            {/* Modal */}
            {selectedFood && (
                <ImageModal
                    foodId={selectedFood._id}
                    images={selectedFood.images}
                    onClose={() => setSelectedFood(null)}
                    onDeleteImage={handleDeleteImage}
                    readOnly={false}
                />
            )}
        </div>
    );
};

export default AdminPanel;
