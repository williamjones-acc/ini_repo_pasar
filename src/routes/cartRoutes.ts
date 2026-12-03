import { Router } from 'express';
import {
    getCart,
    addToCart,
    updateCartItem,
    removeCartItem
} from '../controllers/cartController.ts';
import { authMiddleware } from '../middleware/authMiddleware.ts';

const router = Router();

router.use(authMiddleware);

router.get('/', getCart);
router.post('/', addToCart);
router.put('/:id', updateCartItem);
router.delete('/:id', removeCartItem);

export default router;