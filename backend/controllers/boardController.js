const mongoose = require('mongoose');
const Board = require('../models/Board');
const jsonDb = require('../config/jsonDb');

// @desc    Get all boards for current user
// @route   GET /api/boards
// @access  Private
const getBoards = async (req, res) => {
  try {
    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling getBoards');
      const boards = jsonDb.getBoardsForUser(req.user._id);
      return res.json(boards);
    }

    // --- MongoDB Normal Route ---
    const boards = await Board.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }],
    })
      .select('name description owner members createdAt')
      .populate('owner', 'name username avatarColor');
    
    res.json(boards);
  } catch (error) {
    console.error('Fetch boards error:', error);
    res.status(500).json({ message: 'Server error fetching boards' });
  }
};

// @desc    Get board by ID
// @route   GET /api/boards/:id
// @access  Private
const getBoardById = async (req, res) => {
  try {
    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling getBoardById');
      const board = jsonDb.getBoardById(req.params.id);
      if (!board) return res.status(404).json({ message: 'Board not found' });
      
      // Authorization check (in local fallback owner is string)
      const isOwner = board.owner._id === req.user._id;
      const isMember = board.members.some((m) => m._id === req.user._id);
      
      if (!isOwner && !isMember) {
        return res.status(403).json({ message: 'Unauthorized access to board' });
      }
      return res.json(board);
    }

    // --- MongoDB Normal Route ---
    const board = await Board.findById(req.params.id)
      .populate('owner', 'name username avatarColor')
      .populate('members', 'name username avatarColor')
      .populate('lists.cards.assignedTo', 'name username avatarColor');

    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    // Authorization check
    const isOwner = board.owner._id.toString() === req.user._id.toString();
    const isMember = board.members.some(
      (m) => m._id.toString() === req.user._id.toString()
    );

    if (!isOwner && !isMember) {
      return res.status(403).json({ message: 'Unauthorized access to board' });
    }

    res.json(board);
  } catch (error) {
    console.error('Fetch board by ID error:', error);
    res.status(500).json({ message: 'Server error fetching board' });
  }
};

// @desc    Create a new board
// @route   POST /api/boards
// @access  Private
const createBoard = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Board name is required' });
    }

    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling createBoard');
      const board = jsonDb.createBoard(name, description, req.user._id);
      return res.status(201).json(board);
    }

    // --- MongoDB Normal Route ---
    const defaultLists = [
      { name: 'To Do', cards: [] },
      { name: 'In Progress', cards: [] },
      { name: 'Done', cards: [] }
    ];

    const board = await Board.create({
      name,
      description: description || '',
      owner: req.user._id,
      members: [],
      lists: defaultLists,
    });

    const populatedBoard = await Board.findById(board._id).populate(
      'owner',
      'name username avatarColor'
    );

    res.status(201).json(populatedBoard);
  } catch (error) {
    console.error('Create board error:', error);
    res.status(500).json({ message: 'Server error creating board' });
  }
};

// @desc    Add a new list to board
// @route   POST /api/boards/:id/lists
// @access  Private
const addList = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'List name is required' });
    }

    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling addList');
      const board = jsonDb.addList(req.params.id, name);
      if (!board) return res.status(404).json({ message: 'Board not found' });
      return res.status(201).json(board);
    }

    // --- MongoDB Normal Route ---
    const board = await Board.findById(req.params.id);
    if (!board) return res.status(404).json({ message: 'Board not found' });

    // Validate access
    if (
      board.owner.toString() !== req.user._id.toString() &&
      !board.members.some((m) => m.toString() === req.user._id.toString())
    ) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    board.lists.push({ name, cards: [] });
    await board.save();

    res.status(201).json(board);
  } catch (error) {
    console.error('Add list error:', error);
    res.status(500).json({ message: 'Server error adding list' });
  }
};

// @desc    Add a new card to a specific list
// @route   POST /api/boards/:id/lists/:listId/cards
// @access  Private
const addCard = async (req, res) => {
  try {
    const { title, description, priority } = req.body;
    if (!title) {
      return res.status(400).json({ message: 'Card title is required' });
    }

    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling addCard');
      const board = jsonDb.addCard(req.params.id, req.params.listId, { title, description, priority });
      if (!board) return res.status(404).json({ message: 'Board or List not found' });
      return res.status(201).json(board);
    }

    // --- MongoDB Normal Route ---
    const board = await Board.findById(req.params.id);
    if (!board) return res.status(404).json({ message: 'Board not found' });

    // Find the correct list
    const list = board.lists.id(req.params.listId);
    if (!list) return res.status(404).json({ message: 'List not found' });

    // Add card
    list.cards.push({
      title,
      description: description || '',
      priority: priority || 'low',
    });

    await board.save();

    // Re-fetch with populated assignments
    const updatedBoard = await Board.findById(board._id)
      .populate('owner', 'name username avatarColor')
      .populate('members', 'name username avatarColor')
      .populate('lists.cards.assignedTo', 'name username avatarColor');

    res.status(201).json(updatedBoard);
  } catch (error) {
    console.error('Add card error:', error);
    res.status(500).json({ message: 'Server error adding card' });
  }
};

// @desc    Move / Re-order cards (Drag and Drop backend handler)
// @route   PUT /api/boards/:id/move-card
// @access  Private
const moveCard = async (req, res) => {
  try {
    const { cardId, sourceListId, targetListId, newIndex } = req.body;

    if (!cardId || !sourceListId || !targetListId || typeof newIndex !== 'number') {
      return res.status(400).json({ message: 'Missing move card payload details' });
    }

    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling moveCard');
      const board = jsonDb.moveCard(req.params.id, { cardId, sourceListId, targetListId, newIndex });
      if (!board) return res.status(404).json({ message: 'Board, Source, or Target not found' });
      return res.json(board);
    }

    // --- MongoDB Normal Route ---
    const board = await Board.findById(req.params.id);
    if (!board) return res.status(404).json({ message: 'Board not found' });

    const sourceList = board.lists.id(sourceListId);
    const targetList = board.lists.id(targetListId);

    if (!sourceList || !targetList) {
      return res.status(404).json({ message: 'Source or Target list not found' });
    }

    // Find the card to move
    const cardIndex = sourceList.cards.findIndex((c) => c._id.toString() === cardId);
    if (cardIndex === -1) {
      return res.status(404).json({ message: 'Card not found in source list' });
    }

    // Remove from source list
    const [movedCard] = sourceList.cards.splice(cardIndex, 1);

    // Insert into target list at the correct index
    targetList.cards.splice(newIndex, 0, movedCard);

    await board.save();

    // Re-fetch fully populated board to return
    const updatedBoard = await Board.findById(board._id)
      .populate('owner', 'name username avatarColor')
      .populate('members', 'name username avatarColor')
      .populate('lists.cards.assignedTo', 'name username avatarColor');

    res.json(updatedBoard);
  } catch (error) {
    console.error('Move card error:', error);
    res.status(500).json({ message: 'Server error shifting card' });
  }
};

// @desc    Add a member to a board by username
// @route   POST /api/boards/:id/members
// @access  Private
const addMember = async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ message: 'Username is required' });
    }

    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling addMember');
      const board = jsonDb.getBoardById(req.params.id);
      if (!board) return res.status(404).json({ message: 'Board not found' });

      // Only the owner can invite members
      if (board.owner._id !== req.user._id) {
        return res.status(403).json({ message: 'Only the board owner can invite members' });
      }

      const invitedUser = jsonDb.findUserByUsername(username);
      if (!invitedUser) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (invitedUser._id === req.user._id) {
        return res.status(400).json({ message: 'You are already the owner of this board' });
      }

      // Check if already a member in local DB
      const alreadyMember = board.members.some(m => m._id === invitedUser._id);
      if (alreadyMember) {
        return res.status(400).json({ message: 'User is already a member of this board' });
      }

      const updatedBoard = jsonDb.addMemberToBoard(req.params.id, invitedUser._id);
      return res.status(200).json(updatedBoard);
    }

    // --- MongoDB Normal Route ---
    const board = await Board.findById(req.params.id);
    if (!board) return res.status(404).json({ message: 'Board not found' });

    // Only owner can invite
    if (board.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the board owner can invite members' });
    }

    const User = require('../models/User');
    const invitedUser = await User.findOne({ username: username.toLowerCase() });
    if (!invitedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (invitedUser._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You are already the owner of this board' });
    }

    // Check if already a member
    if (board.members.includes(invitedUser._id)) {
      return res.status(400).json({ message: 'User is already a member of this board' });
    }

    board.members.push(invitedUser._id);
    await board.save();

    const updatedBoard = await Board.findById(board._id)
      .populate('owner', 'name username avatarColor')
      .populate('members', 'name username avatarColor')
      .populate('lists.cards.assignedTo', 'name username avatarColor');

    res.status(200).json(updatedBoard);
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ message: 'Server error adding member' });
  }
};

module.exports = {
  getBoards,
  getBoardById,
  createBoard,
  addList,
  addCard,
  moveCard,
  addMember,
};
