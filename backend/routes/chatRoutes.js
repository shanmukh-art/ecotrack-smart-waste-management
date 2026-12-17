const express = require('express');
const { body } = require('express-validator');
const { sendChatMessage, getChatCapabilities } = require('../controllers/chatController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/capabilities', getChatCapabilities);

router.post(
  '/',
  [
    body('message')
      .trim()
      .isLength({ min: 1, max: 2000 })
      .withMessage('Message must be between 1 and 2000 characters.'),
    body('history').optional().isArray(),
  ],
  validate,
  sendChatMessage
);

module.exports = router;
