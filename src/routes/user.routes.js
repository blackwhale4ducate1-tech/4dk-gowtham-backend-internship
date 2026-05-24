import { Router } from 'express';
import userController, { updateProfileSchema } from '../controllers/userController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';

const router = Router();

// Apply authentication middleware to all user routes
router.use(authenticate);

// Profile operations
router.get('/me', userController.getMe);
router.patch('/me', validate(updateProfileSchema), userController.updateMe);
router.delete('/me', userController.deleteMe);

export default router;
