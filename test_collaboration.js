const path = require('path');
const fs = require('fs');

console.log('🧪 Starting Collaborative API Integration Verification...\n');

// Import JSON Database helper
const jsonDb = require('./backend/config/jsonDb');

const runVerification = async () => {
  try {
    // 1. Reset/delete old database
    const dbPath = path.join(__dirname, 'backend/devboard_db.json');
    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath);
    }

    // 2. Register Owner (sree1234)
    console.log('👤 Registering Owner account (@sree1234)...');
    const owner = await jsonDb.createUser('Sreenath', 'sree1234', 'mypassword123');
    console.log(`✅ Owner registered successfully! ID: ${owner._id}`);

    // 3. Register Collaborator (venu123)
    console.log('\n👥 Registering Collaborator account (@venu123)...');
    const collaborator = await jsonDb.createUser('Venu', 'venu123', 'password123');
    console.log(`✅ Collaborator registered successfully! ID: ${collaborator._id}`);

    // 4. Owner creates a board
    console.log('\n📁 Owner (@sree1234) creating "School Website Project"...');
    const board = jsonDb.createBoard('School Website Project', 'Collaborative sprint board', owner._id);
    console.log(`✅ Board created! Board ID: ${board._id}`);

    // 5. Assert: Collaborator (venu123) cannot see the board yet
    console.log('\n🔒 Verifying that Collaborator (@venu123) cannot see the board yet...');
    const venuBoardsBefore = jsonDb.getBoardsForUser(collaborator._id);
    console.log(`📊 Boards found for @venu123: [${venuBoardsBefore.map(b => b.name).join(', ')}] (Total: ${venuBoardsBefore.length})`);
    if (venuBoardsBefore.length !== 0) {
      throw new Error('Collaborator should not see the private board before invitation!');
    }
    console.log('✅ Privacy verified! Board is successfully private.');

    // 6. Owner invites Collaborator
    console.log('\n➕ Owner (@sree1234) inviting Collaborator (@venu123) to the board...');
    const updatedBoard = jsonDb.addMemberToBoard(board._id, collaborator._id);
    console.log(`✅ Invitation processed successfully!`);
    console.log(`👥 Active Members on Board: [${updatedBoard.members.map(m => `@${m.username}`).join(', ')}]`);

    // 7. Assert: Collaborator (venu123) can now see the board on their workspace!
    console.log('\n🔓 Verifying that Collaborator (@venu123) can now access the board...');
    const venuBoardsAfter = jsonDb.getBoardsForUser(collaborator._id);
    console.log(`📊 Boards found for @venu123: [${venuBoardsAfter.map(b => b.name).join(', ')}] (Total: ${venuBoardsAfter.length})`);
    
    if (venuBoardsAfter.length !== 1 || venuBoardsAfter[0]._id !== board._id) {
      throw new Error('Collaborator failed to retrieve the shared board!');
    }
    console.log('✅ Access granted! Collaborator successfully retrieves the shared board.');

    console.log('\n======================================================');
    console.log('🎉 SUCCESS: REAL-TIME COLLABORATION ROUTING VERIFIED!');
    console.log('📂 Offline DB state written: backend/devboard_db.json');
    console.log('======================================================\n');

  } catch (error) {
    console.error(`\n❌ VERIFICATION FAILURE: ${error.message}`);
  }
};

runVerification();
