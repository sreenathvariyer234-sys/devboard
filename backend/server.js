const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

// Connect database
connectDB();

const app = express();
const server = http.createServer(app);

// Configure Socket.io with CORS
const io = socketIo(server, {
  cors: {
    origin: '*', // Allow connections from any origin for ease of development
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/boards', require('./routes/boardRoutes'));

// Basic Health Check Route
app.get('/', (req, res) => {
  res.json({ message: '🚀 DevBoard Real-Time API is running smoothly!' });
});

// Socket.io Real-Time Event Handling
io.on('connection', (socket) => {
  console.log(`🔌 New WebSocket client connected: ${socket.id}`);

  // 1. Join a specific Board Room
  socket.on('join_board', (boardId) => {
    socket.join(`board_${boardId}`);
    console.log(`👤 Client ${socket.id} joined room: board_${boardId}`);
  });

  // 2. Leave a specific Board Room
  socket.on('leave_board', (boardId) => {
    socket.leave(`board_${boardId}`);
    console.log(`👤 Client ${socket.id} left room: board_${boardId}`);
  });

  // 3. Broadcast card movement events (Drag & Drop)
  socket.on('card_moved', ({ boardId, updatedBoard }) => {
    // Broadcast the updated board to everyone in the room EXCEPT the sender
    socket.to(`board_${boardId}`).emit('board_updated', updatedBoard);
    console.log(`↔️ Card shift broadcasted inside room: board_${boardId}`);
  });

  // 4. Broadcast general board updates (adding list/card)
  socket.on('board_modified', ({ boardId, updatedBoard }) => {
    socket.to(`board_${boardId}`).emit('board_updated', updatedBoard);
    console.log(`📝 Board update broadcasted inside room: board_${boardId}`);
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

// Start Server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`======================================================`);
  console.log(`🌐 Server active on Port: http://localhost:${PORT}`);
  console.log(`🔌 Real-Time Sockets enabled via Socket.io`);
  console.log(`======================================================`);
});
