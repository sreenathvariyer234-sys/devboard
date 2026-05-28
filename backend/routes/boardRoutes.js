const express = require('express');
const router = express.Router();
const {
  getBoards,
  getBoardById,
  createBoard,
  addList,
  addCard,
  moveCard,
  addMember,
} = require('../controllers/boardController');
const { protect } = require('../middleware/auth');

router.use(protect); // Secure all board routes

router.route('/')
  .get(getBoards)
  .post(createBoard);

router.route('/:id')
  .get(getBoardById);

router.route('/:id/members')
  .post(addMember);

router.route('/:id/lists')
  .post(addList);

router.route('/:id/lists/:listId/cards')
  .post(addCard);

router.route('/:id/move-card')
  .put(moveCard);

module.exports = router;
