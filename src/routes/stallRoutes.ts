import { Router } from 'express';
import {
    getStalls,
    createStall,
    updateStall,
    deleteStall
} from '../controllers/stallController.ts';
import {
    authMiddleware,
    adminOnly
} from '../middleware/authMiddleware.ts';

const router = Router();

router.get('/', getStalls);
router.post('/', authMiddleware, adminOnly, createStall);
router.put('/:id', authMiddleware, adminOnly, updateStall);
router.delete('/:id', authMiddleware, adminOnly, deleteStall);

export default router;