import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

import pool from './config/database.js';

import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import productRoutes from './routes/productRoutes.js';
import stallRoutes from './routes/stallRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import orderRoutes from './routes/orderRoutes.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
    '/uploads',
    express.static(path.join(process.cwd(), 'uploads'))
);

app.get('/', (_req: Request, res: Response) => {
    res.json({
        message: 'API Pasar Segar berjalan.',
        status: 'online'
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/stalls', stallRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);

app.use(
    (
        error: any,
        _req: Request,
        res: Response,
        _next: NextFunction
    ) => {
        console.error(error);

        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                message: 'Ukuran gambar maksimal 5 MB.'
            });
        }

        return res.status(500).json({
            message: error.message || 'Terjadi kesalahan server.'
        });
    }
);

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
    try {
        const connection = await pool.getConnection();
        console.log('MySQL berhasil terhubung.');
        connection.release();

        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server berjalan di http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Gagal terhubung ke MySQL:', error);
        process.exit(1);
    }
}

startServer();