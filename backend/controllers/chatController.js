const asyncHandler = require('../utils/asyncHandler');
const { runRoleChat, getToolsForRole } = require('../services/chatService');

// POST /api/chat
const sendChatMessage = asyncHandler(async (req, res) => {
  const { message, history = [] } = req.body;

  const result = await runRoleChat({
    user: req.user,
    message,
    history,
  });

  res.status(200).json({
    success: true,
    data: {
      reply: result.reply,
      role: req.user.role,
      model: result.model,
      actionsExecuted: result.actionsExecuted,
      mutated: result.mutated,
    },
  });
});

// GET /api/chat/capabilities
const getChatCapabilities = asyncHandler(async (req, res) => {
  const tools = getToolsForRole(req.user.role).map((t) => ({
    name: t.name,
    description: t.description,
  }));

  res.status(200).json({
    success: true,
    data: {
      role: req.user.role,
      tools,
    },
  });
});

module.exports = {
  sendChatMessage,
  getChatCapabilities,
};
