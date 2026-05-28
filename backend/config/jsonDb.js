const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_FILE = path.join(__dirname, '../devboard_db.json');

// Initialize database file if it doesn't exist
const initDB = () => {
  if (!fs.existsSync(DB_FILE)) {
    const initialData = {
      users: [],
      boards: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
  }
};

const readData = () => {
  initDB();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    return { users: [], boards: [] };
  }
};

const writeData = (data) => {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
};

// --- User Operations ---
const findUserByUsername = (username) => {
  const data = readData();
  return data.users.find(u => u.username === username.toLowerCase());
};

const findUserById = (id) => {
  const data = readData();
  const user = data.users.find(u => u._id === id);
  if (user) {
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
  return null;
};

const createUser = async (name, username, password) => {
  const data = readData();
  
  // Hash password
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);
  
  const colors = ['#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#10b981', '#f59e0b', '#3b82f6'];
  const avatarColor = colors[Math.floor(Math.random() * colors.length)];
  
  const newUser = {
    _id: 'user_' + Date.now() + Math.random().toString(36).substr(2, 5),
    name,
    username: username.toLowerCase(),
    password: hashedPassword,
    avatarColor,
    createdAt: new Date().toISOString()
  };
  
  data.users.push(newUser);
  writeData(data);
  
  const { password: _, ...userWithoutPassword } = newUser;
  return userWithoutPassword;
};

// --- Board Operations ---
const getBoardsForUser = (userId) => {
  const data = readData();
  return data.boards.filter(b => b.owner === userId || b.members.includes(userId))
    .map(b => {
      // Mock populate owner details
      const ownerUser = data.users.find(u => u._id === b.owner);
      return {
        _id: b._id,
        name: b.name,
        description: b.description,
        createdAt: b.createdAt,
        owner: ownerUser ? {
          _id: ownerUser._id,
          name: ownerUser.name,
          username: ownerUser.username,
          avatarColor: ownerUser.avatarColor
        } : { name: 'Unknown' }
      };
    });
};

const getBoardById = (boardId, usersList = null) => {
  const data = readData();
  const board = data.boards.find(b => b._id === boardId);
  if (!board) return null;

  const users = usersList || data.users;

  // Mock populate owner and members
  const ownerUser = users.find(u => u._id === board.owner);
  const populatedMembers = board.members.map(mId => {
    const u = users.find(user => user._id === mId);
    return u ? { _id: u._id, name: u.name, username: u.username, avatarColor: u.avatarColor } : null;
  }).filter(Boolean);

  // Mock populate cards assignment
  const populatedLists = board.lists.map(list => {
    const populatedCards = list.cards.map(card => {
      const assignedUsers = (card.assignedTo || []).map(aId => {
        const u = users.find(user => user._id === aId);
        return u ? { _id: u._id, name: u.name, username: u.username, avatarColor: u.avatarColor } : null;
      }).filter(Boolean);

      return {
        ...card,
        assignedTo: assignedUsers
      };
    });

    return {
      ...list,
      cards: populatedCards
    };
  });

  return {
    ...board,
    owner: ownerUser ? { _id: ownerUser._id, name: ownerUser.name, username: ownerUser.username, avatarColor: ownerUser.avatarColor } : { name: 'Unknown' },
    members: populatedMembers,
    lists: populatedLists
  };
};

const createBoard = (name, description, ownerId) => {
  const data = readData();
  
  const defaultLists = [
    { _id: 'list_todo_' + Date.now(), name: 'To Do', cards: [], createdAt: new Date().toISOString() },
    { _id: 'list_prog_' + Date.now(), name: 'In Progress', cards: [], createdAt: new Date().toISOString() },
    { _id: 'list_done_' + Date.now(), name: 'Done', cards: [], createdAt: new Date().toISOString() }
  ];

  const newBoard = {
    _id: 'board_' + Date.now() + Math.random().toString(36).substr(2, 5),
    name,
    description: description || '',
    owner: ownerId,
    members: [],
    lists: defaultLists,
    createdAt: new Date().toISOString()
  };

  data.boards.push(newBoard);
  writeData(data);

  return getBoardById(newBoard._id, data.users);
};

const addList = (boardId, listName) => {
  const data = readData();
  const board = data.boards.find(b => b._id === boardId);
  if (!board) return null;

  const newList = {
    _id: 'list_' + Date.now() + Math.random().toString(36).substr(2, 5),
    name: listName,
    cards: [],
    createdAt: new Date().toISOString()
  };

  board.lists.push(newList);
  writeData(data);

  return getBoardById(boardId, data.users);
};

const addCard = (boardId, listId, cardData) => {
  const data = readData();
  const board = data.boards.find(b => b._id === boardId);
  if (!board) return null;

  const list = board.lists.find(l => l._id === listId);
  if (!list) return null;

  const newCard = {
    _id: 'card_' + Date.now() + Math.random().toString(36).substr(2, 5),
    title: cardData.title,
    description: cardData.description || '',
    priority: cardData.priority || 'low',
    assignedTo: [],
    createdAt: new Date().toISOString()
  };

  list.cards.push(newCard);
  writeData(data);

  return getBoardById(boardId, data.users);
};

const moveCard = (boardId, { cardId, sourceListId, targetListId, newIndex }) => {
  const data = readData();
  const board = data.boards.find(b => b._id === boardId);
  if (!board) return null;

  const sourceList = board.lists.find(l => l._id === sourceListId);
  const targetList = board.lists.find(l => l._id === targetListId);

  if (!sourceList || !targetList) return null;

  const cardIndex = sourceList.cards.findIndex(c => c._id === cardId);
  if (cardIndex === -1) return null;

  const [movedCard] = sourceList.cards.splice(cardIndex, 1);
  targetList.cards.splice(newIndex, 0, movedCard);

  writeData(data);

  return getBoardById(boardId, data.users);
};

const addMemberToBoard = (boardId, memberId) => {
  const data = readData();
  const board = data.boards.find(b => b._id === boardId);
  if (!board) return null;

  if (!board.members) {
    board.members = [];
  }

  if (!board.members.includes(memberId)) {
    board.members.push(memberId);
    writeData(data);
  }

  return getBoardById(boardId, data.users);
};

module.exports = {
  findUserByUsername,
  findUserById,
  createUser,
  getBoardsForUser,
  getBoardById,
  createBoard,
  addList,
  addCard,
  moveCard,
  addMemberToBoard
};
