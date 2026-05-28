import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

const Dashboard = ({ onSelectBoard }) => {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardDesc, setNewBoardDesc] = useState('');
  const [error, setError] = useState('');

  const { user, logout, authFetch } = useContext(AuthContext);

  const fetchBoards = async () => {
    try {
      const res = await authFetch('/api/boards');
      const data = await res.json();
      setBoards(data);
    } catch (err) {
      console.error('Error fetching boards:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoards();
  }, []);

  const handleCreateBoard = async (e) => {
    e.preventDefault();
    setError('');

    if (!newBoardName.trim()) {
      return setError('Board name is required');
    }

    try {
      const res = await authFetch('/api/boards', {
        method: 'POST',
        body: JSON.stringify({ name: newBoardName, description: newBoardDesc }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create board');

      setBoards([...boards, data]);
      setNewBoardName('');
      setNewBoardDesc('');
      setShowModal(false);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header bar */}
      <header className="dashboard-header">
        <h1 className="glow-text" style={{ fontSize: '1.8rem', fontWeight: 800 }}>
          📊 DevBoard
        </h1>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: user?.avatarColor || '#6366f1',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.95rem',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>{user?.name}</span>
          </div>
          <button onClick={logout} className="btn btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
            Logout
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main style={{ padding: '3.5rem 6%', flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
          <div>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.25rem' }}>My Workspace</h2>
            <p style={{ color: 'var(--text-muted)' }}>Collaborative sprint boards you belong to.</p>
          </div>
          <button onClick={() => setShowModal(true)} className="btn btn-primary">
            + New Board
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '5rem', color: 'var(--text-muted)' }}>
            Loading workspaces...
          </div>
        ) : boards.length === 0 ? (
          <div className="glass-panel" style={{ textAlign: 'center', padding: '6rem 3rem', borderStyle: 'dashed' }}>
            <h3 style={{ fontSize: '1.4rem', marginBottom: '0.5rem' }}>No Boards Found</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Get started by creating your very first collaborative board!</p>
            <button onClick={() => setShowModal(true)} className="btn btn-primary" style={{ width: 'auto' }}>
              Create a Board
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: '2rem',
            }}
          >
            {boards.map((board) => (
              <div
                key={board._id}
                onClick={() => onSelectBoard(board._id)}
                className="glass-panel"
                style={{
                  padding: '2rem',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '180px',
                }}
              >
                <div>
                  <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📁 {board.name}
                  </h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', lineClamp: 2, WebkitLineClamp: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {board.description || 'No description provided.'}
                  </p>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-glass)' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-dimmed)' }}>
                    Created on {new Date(board.createdAt).toLocaleDateString()}
                  </span>
                  <div
                    title={`Owner: ${board.owner?.name}`}
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      backgroundColor: board.owner?.avatarColor || '#a855f7',
                      color: 'white',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {board.owner?.name?.charAt(0).toUpperCase()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Creation Modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: '1.6rem', marginBottom: '1.5rem' }}>Create Board</h2>

            {error && (
              <div className="badge-high" style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.8rem', display: 'block', textTransform: 'none' }}>
                ⚠️ {error}
              </div>
            )}

            <form onSubmit={handleCreateBoard} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Board Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Q3 Sprint Board"
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Description (Optional)</label>
                <textarea
                  className="form-input"
                  style={{ minHeight: '80px', resize: 'vertical' }}
                  placeholder="What is this sprint about?"
                  value={newBoardDesc}
                  onChange={(e) => setNewBoardDesc(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
