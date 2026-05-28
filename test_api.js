const path = require('path');
const fs = require('fs');

console.log('🧪 Starting Local Fallback Database Integration Tests...\n');

// Import our JSON Database helper
const jsonDb = require('./backend/config/jsonDb');
const bcrypt = require('./backend/node_modules/bcryptjs');

const runTests = async () => {
  try {
    // 1. Reset/delete any old test database files
    const dbPath = path.join(__dirname, 'backend/devboard_db.json');
    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath);
      console.log('🧹 Cleaned up old test database file.');
    }

    // 2. Test User Registration
    console.log('👤 Testing User Registration...');
    const name = 'Sreenath';
    const username = 'sree1234';
    const password = 'mypassword123';

    const user = await jsonDb.createUser(name, username, password);
    console.log(`✅ Created User: ${user.name} (@${user.username}) with ID: ${user._id}`);
    
    if (user.username !== username) {
      throw new Error('Username mismatch!');
    }

    // 3. Test Finding User by Username
    console.log('\n🔍 Testing User Search by Username...');
    const foundByUsername = jsonDb.findUserByUsername(username);
    if (!foundByUsername) {
      throw new Error('User not found by username!');
    }
    console.log(`✅ Found User by Username. Hashed Password: ${foundByUsername.password.substring(0, 15)}...`);

    // 4. Test Password Hashing & Verification (Bcrypt)
    console.log('\n🔑 Testing Password Hashing & Verification...');
    const isMatch = await bcrypt.compare(password, foundByUsername.password);
    if (!isMatch) {
      throw new Error('Bcrypt password match failed!');
    }
    console.log('✅ Hashed password verified successfully via Bcrypt!');

    // 5. Test Board Creation
    console.log('\n📁 Testing Collaborative Board Creation...');
    const boardName = 'Sprint 1: Core System';
    const boardDesc = 'Building our MERN stack application!';
    const board = jsonDb.createBoard(boardName, boardDesc, user._id);
    
    console.log(`✅ Created Board: "${board.name}" with ID: ${board._id}`);
    console.log(`📅 Board lists auto-generated: [${board.lists.map(l => l.name).join(', ')}]`);
    
    if (board.lists.length !== 3) {
      throw new Error('Default lists were not generated correctly!');
    }

    // 6. Test Column Creation (Add List)
    console.log('\n➕ Testing Column Creation...');
    const updatedBoardWithList = jsonDb.addList(board._id, 'Q&A Review');
    console.log(`✅ Added Column: "${updatedBoardWithList.lists[3].name}" successfully!`);
    
    if (updatedBoardWithList.lists.length !== 4) {
      throw new Error('List addition failed!');
    }

    // 7. Test Task Card Creation (Add Card)
    console.log('\n🎴 Testing Task Card Creation...');
    const cardTitle = 'Integrate WebSockets';
    const cardDesc = 'Connect Socket.io room events.';
    const targetListId = updatedBoardWithList.lists[0]._id; // 'To Do' column
    
    const updatedBoardWithCard = jsonDb.addCard(board._id, targetListId, {
      title: cardTitle,
      description: cardDesc,
      priority: 'high'
    });
    
    const addedCard = updatedBoardWithCard.lists[0].cards[0];
    console.log(`✅ Added Task Card: "${addedCard.title}" with Priority: [${addedCard.priority}]`);
    console.log(`📝 Card Details: "${addedCard.description}"`);
    
    if (updatedBoardWithCard.lists[0].cards.length !== 1) {
      throw new Error('Card creation failed!');
    }

    // 8. Test Drag and Drop (Move Card)
    console.log('\n↔️ Testing Drag-and-Drop Card Shift...');
    const sourceListId = updatedBoardWithCard.lists[0]._id; // 'To Do'
    const destListId = updatedBoardWithCard.lists[1]._id;   // 'In Progress'
    const cardId = addedCard._id;

    const dragDroppedBoard = jsonDb.moveCard(board._id, {
      cardId,
      sourceListId,
      targetListId: destListId,
      newIndex: 0
    });

    console.log('✅ Drag-and-Drop state machine executed successfully!');
    console.log(`🎴 Card "${dragDroppedBoard.lists[1].cards[0].title}" shifted successfully: "To Do" ➡️ "In Progress"`);

    if (dragDroppedBoard.lists[0].cards.length !== 0 || dragDroppedBoard.lists[1].cards.length !== 1) {
      throw new Error('Card movement state assertion failed!');
    }

    console.log('\n======================================================');
    console.log('🎉 SUCCESS: ALL OFFLINE-FALLBACK TESTS PASSED FLAWLESSLY!');
    console.log('📂 Local Database File written: backend/devboard_db.json');
    console.log('======================================================\n');

  } catch (error) {
    console.error(`\n❌ TEST FAILURE: ${error.message}`);
  }
};

runTests();
