import type { Response } from 'express';
import pool from '../config/database.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { AuthRequest } from '../middleware/authMiddleware.js';

export async function getCart(req: AuthRequest, res: Response) {
    try {
        const userId = req.user!.id;

        const [rows] = await pool.execute<RowDataPacket[]>(
            `SELECT
                ci.id,
                ci.product_id,
                ci.quantity,
                p.name,
                p.price,
                p.image_url,
                p.stock,
                p.unit,
                p.weight,
                (p.price * ci.quantity) AS subtotal
             FROM cart_items ci
             INNER JOIN products p ON p.id = ci.product_id
             WHERE ci.user_id = ? AND p.is_active = 1
             ORDER BY ci.created_at DESC`,
            [userId]
        );

        const subtotal = rows.reduce(
            (total, item) => total + Number(item.subtotal),
            0
        );

        return res.json({
            data: rows,
            subtotal
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil keranjang.'
        });
    }
}

export async function addToCart(req: AuthRequest, res: Response) {
    try {
        const userId = req.user!.id;
        const { product_id, quantity } = req.body;

        const amount = Number(quantity);

        if (!product_id || !Number.isInteger(amount) || amount < 1) {
            return res.status(400).json({
                message: 'Produk dan jumlah yang valid wajib diisi.'
            });
        }

        const [products] = await pool.execute<RowDataPacket[]>(
            `SELECT id, stock, is_active
             FROM products WHERE id = ? LIMIT 1`,
            [product_id]
        );

        if (products.length === 0 || !products[0].is_active) {
            return res.status(404).json({
                message: 'Produk tidak ditemukan atau tidak tersedia.'
            });
        }

        const [existing] = await pool.execute<RowDataPacket[]>(
            `SELECT quantity FROM cart_items
             WHERE user_id = ? AND product_id = ?`,
            [userId, product_id]
        );

        const currentQuantity = existing.length
            ? Number(existing[0].quantity)
            : 0;

        if (currentQuantity + amount > Number(products[0].stock)) {
            return res.status(400).json({
                message: 'Jumlah melebihi stok produk.'
            });
        }

        await pool.execute<ResultSetHeader>(
            `INSERT INTO cart_items (user_id, product_id, quantity)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE
             quantity = quantity + VALUES(quantity)`,
            [userId, product_id, amount]
        );

        return res.status(200).json({
            message: 'Produk berhasil ditambahkan ke keranjang.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal menambahkan produk ke keranjang.'
        });
    }
}

export async function updateCartItem(req: AuthRequest, res: Response) {
    try {
        const userId = req.user!.id;
        const quantity = Number(req.body.quantity);

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                message: 'Jumlah harus minimal 1.'
            });
        }

        const [items] = await pool.execute<RowDataPacket[]>(
            `SELECT ci.id, p.stock
             FROM cart_items ci
             INNER JOIN products p ON p.id = ci.product_id
             WHERE ci.id = ? AND ci.user_id = ?`,
            [Number(req.params.id), userId]
        );

        if (items.length === 0) {
            return res.status(404).json({
                message: 'Item keranjang tidak ditemukan.'
            });
        }

        if (quantity > Number(items[0].stock)) {
            return res.status(400).json({
                message: 'Jumlah melebihi stok.'
            });
        }

        await pool.execute(
            `UPDATE cart_items
             SET quantity = ?
             WHERE id = ? AND user_id = ?`,
            [quantity, Number(req.params.id), userId]
        );

        return res.json({
            message: 'Jumlah keranjang diperbarui.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal memperbarui keranjang.'
        });
    }
}

export async function removeCartItem(req: AuthRequest, res: Response) {
    try {
        const [result] = await pool.execute<ResultSetHeader>(
            'DELETE FROM cart_items WHERE id = ? AND user_id = ?',
            [Number(req.params.id), req.user!.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Item keranjang tidak ditemukan.'
            });
        }

        return res.json({
            message: 'Item berhasil dihapus.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal menghapus item.'
        });
    }
}