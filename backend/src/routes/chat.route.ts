import { Router } from 'express';
import { ChatController } from '../controllers/chat.controller';

const router = Router();

router.post('/', ChatController.createConversation);
router.get('/', ChatController.listConversations);
router.get('/:conversationId', ChatController.getConversation);
router.delete('/:conversationId', ChatController.deleteConversation);
router.post('/:conversationId/messages', ChatController.sendMessage);

export default router;
