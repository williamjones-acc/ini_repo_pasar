import { Router } from 'express';
import {
    getProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
} from '../controllers/productController.js';
import {
    authMiddleware,
    adminOnly
} from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/', getProducts);
router.get('/:id', getProductById);

router.post(
    '/',
    authMiddleware,
    adminOnly,
    upload.single('image'),
    createProduct
);

router.put(
    '/:id',
    authMiddleware,
    adminOnly,
    upload.single('image'),
    updateProduct
);

router.delete(
    '/:id',
    authMiddleware,
    adminOnly,
    deleteProduct
);

export default router;