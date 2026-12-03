import { Router } from 'express';
import {
    createOrder,
    getMyOrders,
    getOrderById,
    getAllOrders,
    updateOrderStatus
} from '../controllers/orderController.js';
import {
    authMiddleware,
    adminOnly
} from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.post('/', createOrder);
router.get('/my', getMyOrders);
router.get('/admin/all', adminOnly, getAllOrders);
router.put('/:id/status', adminOnly, updateOrderStatus);
router.get('/:id', getOrderById);

export default router;