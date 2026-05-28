import React, { useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';

const BoardView = ({ boardId, onBack }) => {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modals & inputs state
  const [showListModal, setShowListModal] = useState(false);
  const [newListName, setNewListName] = useState('');
  
  const [showCardModal, setShowCardModal] = useState(false);
  const [targetListId, setTargetListId] = useState('');
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardDesc, setNewCardDesc] = useState('');
  const [newCardPriority, setNewCardPriority] = useState('low');

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');

  const { authFetch } = useContext(AuthContext);
  const socket = useContext(SocketContext);
  
  // Drag references
  const dragItem = useRef(null);
  const dragSourceList = useRef(null);

  const fetchBoardDetails = async () => {
    try {
      const res = await authFetch(`/api/boards/${boardId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to fetch board details');
      setBoard(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoardDetails();

    // Join Board WS Room
    if (socket) {
      socket.emit('join_board', boardId);

      // Listen for updates from other members
      socket.on('board_updated', (updatedBoard) => {
        console.log('🔄 Board updated in real-time by peer');
        setBoard(updatedBoard);
      });
    }

    return () => {
      if (socket) {
        socket.emit('leave_board', boardId);
        socket.off('board_updated');
      }
    };
  }, [boardId, socket]);

  // --- List CRUD ---
  const handleAddList = async (e) => {
    e.preventDefault();
    if (!newListName.trim()) return;

    try {
      const res = await authFetch(`/api/boards/${boardId}/lists`, {
        method: 'POST',
        body: JSON.stringify({ name: newListName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add list');
      
      setBoard(data);
      setNewListName('');
      setShowListModal(false);

      // Notify other room users
      if (socket) socket.emit('board_modified', { boardId, updatedBoard: data });
    } catch (err) {
      alert(err.message);
    }
  };

  // --- Card CRUD ---
  const handleAddCard = async (e) => {
    e.preventDefault();
    if (!newCardTitle.trim()) return;

    try {
      const res = await authFetch(`/api/boards/${boardId}/lists/${targetListId}/cards`, {
        method: 'POST',
        body: JSON.stringify({
          title: newCardTitle,
          description: newCardDesc,
          priority: newCardPriority,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add card');

      setBoard(data);
      setNewCardTitle('');
      setNewCardDesc('');
      setNewCardPriority('low');
      setShowCardModal(false);

      // Notify other room users
      if (socket) socket.emit('board_modified', { boardId, updatedBoard: data });
    } catch (err) {
      alert(err.message);
    }
  };

  // --- Invite Member ---
  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!inviteUsername.trim()) return;

    try {
      const res = await authFetch(`/api/boards/${boardId}/members`, {
        method: 'POST',
        body: JSON.stringify({ username: inviteUsername.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to invite member');

      setBoard(data);
      setInviteUsername('');
      setShowInviteModal(false);
      
      // Notify other room users via WebSocket
      if (socket) socket.emit('board_modified', { boardId, updatedBoard: data });
    } catch (err) {
      alert(err.message);
    }
  };

  // --- Native Drag and Drop Logic ---
  const handleDragStart = (e, cardId, sourceListId) => {
    dragItem.current = cardId;
    dragSourceList.current = sourceListId;
    
    // Add dragging style after brief timeout to keep ghost image visible
    setTimeout(() => {
      const cardEl = document.getElementById(`card-${cardId}`);
      if (cardEl) cardEl.classList.add('card-dragging');
    }, 0);
  };

  const handleDragEnd = (e, cardId) => {
    const cardEl = document.getElementById(`card-${cardId}`);
    if (cardEl) cardEl.classList.remove('card-dragging');
    
    dragItem.current = null;
    dragSourceList.current = null;
  };

  const handleDragOver = (e, listId) => {
    e.preventDefault();
    const listEl = document.getElementById(`list-container-${listId}`);
    if (listEl) listEl.classList.add('list-drop-hover');
  };

  const handleDragLeave = (e, listId) => {
    const listEl = document.getElementById(`list-container-${listId}`);
    if (listEl) listEl.classList.remove('list-drop-hover');
  };

  const handleDrop = async (e, targetListId) => {
    e.preventDefault();
    const listEl = document.getElementById(`list-container-${targetListId}`);
    if (listEl) listEl.classList.remove('list-drop-hover');

    const cardId = dragItem.current;
    const sourceListId = dragSourceList.current;

    if (!cardId || !sourceListId) return;
    
    // If dropped in the same list, we can keep position or calculate index.
    // For simplicity and high visual polish, let's update local UI immediately
    // then sync to backend.
    
    // Optimistic UI updates
    const updatedBoard = { ...board };
    const sourceList = updatedBoard.lists.find(l => l._id === sourceListId);
    const targetList = updatedBoard.lists.find(l => l._id === targetListId);
    
    if (!sourceList || !targetList) return;

    const cardIndex = sourceList.cards.findIndex(c => c._id === cardId);
    if (cardIndex === -1) return;

    const [movedCard] = sourceList.cards.splice(cardIndex, 1);
    
    // Append to end of new list or insert. Let's append to target list
    targetList.cards.push(movedCard);
    setBoard(updatedBoard);

    // Sync to backend repository
    try {
      const res = await authFetch(`/api/boards/${boardId}/move-card`, {
        method: 'PUT',
        body: JSON.stringify({
          cardId,
          sourceListId,
          targetListId,
          newIndex: targetList.cards.length - 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to sync card shift');
      
      setBoard(data);
      // Broadcast WebSocket real-time changes
      if (socket) socket.emit('card_moved', { boardId, updatedBoard: data });
    } catch (err) {
      console.error(err.message);
      // Revert to original board details if sync fails
      fetchBoardDetails();
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '10rem', color: 'var(--text-muted)' }}>Loading active sprint board...</div>;
  }

  if (error || !board) {
    return (
      <div style={{ textAlign: 'center', padding: '6rem 3rem' }}>
        <h3 style={{ color: 'var(--high)', fontSize: '1.5rem', marginBottom: '1rem' }}>⚠️ Board Access Error</h3>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>{error || 'You do not have access to this board.'}</p>
        <button onClick={onBack} className="btn btn-secondary">Back to Dashboard</button>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Dynamic Header */}
      <header className="dashboard-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <button onClick={onBack} className="btn btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
            ← Workspace
          </button>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>📂 {board.name}</h1>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{board.description || 'Sprint workspace'}</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          {/* Active Collaborators Avatars */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {/* Owner circle */}
            <div
              title={`Owner: ${board.owner?.name} (@${board.owner?.username})`}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: board.owner?.avatarColor || '#6366f1',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.8rem',
                border: '2px solid var(--primary)',
              }}
            >
              {board.owner?.name?.charAt(0).toUpperCase()}
            </div>

            {/* Members circles */}
            {(board.members || []).map((member) => (
              <div
                key={member._id}
                title={`Collaborator: ${member.name} (@${member.username})`}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: member.avatarColor || '#a855f7',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  border: '1px solid rgba(255,255,255,0.2)',
                  marginLeft: '-8px', // Stack avatars slightly
                }}
              >
                {member.name?.charAt(0).toUpperCase()}
              </div>
            ))}

            {/* Plus Invite Button */}
            <button
              onClick={() => setShowInviteModal(true)}
              className="btn btn-secondary"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.1rem',
                cursor: 'pointer',
              }}
              title="Invite Collaborator"
            >
              +
            </button>
          </div>

          <button onClick={() => setShowListModal(true)} className="btn btn-primary" style={{ padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}>
            + Add Column
          </button>
        </div>
      </header>

      {/* Board Layout Grid */}
      <div className="board-container">
        <div className="lists-wrapper">
          {board.lists.map((list) => (
            <div
              key={list._id}
              id={`list-container-${list._id}`}
              onDragOver={(e) => handleDragOver(e, list._id)}
              onDragLeave={(e) => handleDragLeave(e, list._id)}
              onDrop={(e) => handleDrop(e, list._id)}
              className="board-list"
            >
              <div className="list-header">
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'white' }}>
                  {list.name} <span style={{ color: 'var(--text-muted)', fontWeight: 500, fontSize: '0.85rem', marginLeft: '0.5rem' }}>({list.cards.length})</span>
                </h3>
                <button
                  onClick={() => {
                    setTargetListId(list._id);
                    setShowCardModal(true);
                  }}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem', fontWeight: 600 }}
                  title="Add task card"
                >
                  +
                </button>
              </div>

              {/* Tasks List */}
              <div className="cards-container">
                {list.cards.length === 0 ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)', minHeight: '100px', color: 'var(--text-dimmed)', fontSize: '0.8rem' }}>
                    Empty Column
                  </div>
                ) : (
                  list.cards.map((card) => (
                    <div
                      key={card._id}
                      id={`card-${card._id}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, card._id, list._id)}
                      onDragEnd={(e) => handleDragEnd(e, card._id)}
                      className="task-card"
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                        <span className={`badge badge-${card.priority}`}>
                          {card.priority}
                        </span>
                      </div>
                      <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'white', marginBottom: '0.35rem' }}>
                        {card.title}
                      </h4>
                      {card.description && (
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineClamp: 3, WebkitLineClamp: 3, display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {card.description}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* List Modal */}
      {showListModal && (
        <div className="modal-backdrop" onClick={() => setShowListModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '1.25rem' }}>Add Column</h2>
            <form onSubmit={handleAddList} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Column Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. In Review"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowListModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Card Modal */}
      {showCardModal && (
        <div className="modal-backdrop" onClick={() => setShowCardModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '1.25rem' }}>Add Task Card</h2>
            <form onSubmit={handleAddCard} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Task Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Integrate Socket.io backend"
                  value={newCardTitle}
                  onChange={(e) => setNewCardTitle(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Description</label>
                <textarea
                  className="form-input"
                  style={{ minHeight: '80px', resize: 'vertical' }}
                  placeholder="Describe the objective..."
                  value={newCardDesc}
                  onChange={(e) => setNewCardDesc(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Priority</label>
                <select
                  className="form-input"
                  value={newCardPriority}
                  onChange={(e) => setNewCardPriority(e.target.value)}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowCardModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  Add Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invite Collaborator Modal */}
      {showInviteModal && (
        <div className="modal-backdrop" onClick={() => setShowInviteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '1.25rem' }}>Invite Collaborator</h2>
            <form onSubmit={handleInviteMember} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>Username</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. sree1234"
                  value={inviteUsername}
                  onChange={(e) => setInviteUsername(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowInviteModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BoardView;
