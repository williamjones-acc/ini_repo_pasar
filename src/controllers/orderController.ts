import type { Response } from 'express';
import pool from '../config/database.ts';
import type { AuthRequest } from '../middleware/authMiddleware.ts';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { randomUUID } from 'crypto';

export async function createOrder(req: AuthRequest, res: Response) {
    const connection = await pool.getConnection();

    try {
        const userId = req.user!.id;
        const {
            address,
            delivery_slot,
            payment_method,
            notes
        } = req.body;

        if (!address || !delivery_slot || !payment_method) {
            return res.status(400).json({
                message: 'Alamat, jadwal pengiriman, dan pembayaran wajib diisi.'
            });
        }

        await connection.beginTransaction();

        const [items] = await connection.execute<RowDataPacket[]>(
            `SELECT
                ci.product_id,
                ci.quantity,
                p.name,
                p.price,
                p.stock,
                p.is_active
             FROM cart_items ci
             INNER JOIN products p ON p.id = ci.product_id
             WHERE ci.user_id = ?
             FOR UPDATE`,
            [userId]
        );

        if (items.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                message: 'Keranjang masih kosong.'
            });
        }

        let subtotal = 0;

        for (const item of items) {
            const quantity = Number(item.quantity);
            const stock = Number(item.stock);

            if (!item.is_active || quantity > stock) {
                await connection.rollback();

                return res.status(400).json({
                    message: `Stok produk ${item.name} tidak mencukupi.`
                });
            }

            subtotal += Number(item.price) * quantity;
        }

        const deliveryFee = subtotal >= 100000 ? 0 : 8000;
        const discount = subtotal >= 100000 ? 5000 : 0;
        const total = subtotal + deliveryFee - discount;

        const bookingCode = `PS-${randomUUID()
            .replace(/-/g, '')
            .slice(0, 10)
            .toUpperCase()}`;

        const [orderResult] = await connection.execute<ResultSetHeader>(
            `INSERT INTO orders (
                booking_code,
                user_id,
                address,
                delivery_slot,
                payment_method,
                notes,
                subtotal,
                delivery_fee,
                discount,
                total,
                status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Diproses')`,
            [
                bookingCode,
                userId,
                address,
                delivery_slot,
                payment_method,
                notes || null,
                subtotal,
                deliveryFee,
                discount,
                total
            ]
        );

        for (const item of items) {
            const quantity = Number(item.quantity);
            const price = Number(item.price);

            await connection.execute(
                `INSERT INTO order_items (
                    order_id,
                    product_id,
                    product_name,
                    price,
                    quantity,
                    subtotal
                ) VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    orderResult.insertId,
                    item.product_id,
                    item.name,
                    price,
                    quantity,
                    price * quantity
                ]
            );

            await connection.execute(
                `UPDATE products
                 SET stock = stock - ?
                 WHERE id = ?`,
                [quantity, item.product_id]
            );
        }

        await connection.execute(
            'DELETE FROM cart_items WHERE user_id = ?',
            [userId]
        );

        await connection.commit();

        return res.status(201).json({
            message: 'Pesanan berhasil dibuat.',
            data: {
                id: orderResult.insertId,
                booking_code: bookingCode,
                subtotal,
                delivery_fee: deliveryFee,
                discount,
                total,
                status: 'Diproses'
            }
        });
    } catch (error) {
        await connection.rollback();
        console.error(error);

        return res.status(500).json({
            message: 'Gagal membuat pesanan.'
        });
    } finally {
        connection.release();
    }
}

export async function getMyOrders(req: AuthRequest, res: Response) {
    try {
        const [orders] = await pool.execute<RowDataPacket[]>(
            `SELECT *
             FROM orders
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.user!.id]
        );

        for (const order of orders) {
            const [items] = await pool.execute<RowDataPacket[]>(
                `SELECT *
                 FROM order_items
                 WHERE order_id = ?`,
                [order.id]
            );

            order.items = items;
        }

        return res.json({
            data: orders
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil riwayat pesanan.'
        });
    }
}

export async function getOrderById(req: AuthRequest, res: Response) {
    try {
        const [orders] = await pool.execute<RowDataPacket[]>(
            `SELECT *
             FROM orders
             WHERE id = ? AND user_id = ?
             LIMIT 1`,
            [Number(req.params.id), req.user!.id]
        );

        if (orders.length === 0) {
            return res.status(404).json({
                message: 'Pesanan tidak ditemukan.'
            });
        }

        const [items] = await pool.execute<RowDataPacket[]>(
            'SELECT * FROM order_items WHERE order_id = ?',
            [orders[0].id]
        );

        return res.json({
            data: {
                ...orders[0],
                items
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil detail pesanan.'
        });
    }
}

export async function getAllOrders(_req: AuthRequest, res: Response) {
    try {
        const [orders] = await pool.execute<RowDataPacket[]>(
            `SELECT
                o.*,
                u.name AS customer_name,
                u.email AS customer_email
             FROM orders o
             INNER JOIN users u ON u.id = o.user_id
             ORDER BY o.created_at DESC`
        );

        return res.json({
            data: orders
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil seluruh pesanan.'
        });
    }
}

export async function updateOrderStatus(req: AuthRequest, res: Response) {
    try {
        const allowedStatuses = [
            'Menunggu Pembayaran',
            'Diproses',
            'Dikirim',
            'Selesai',
            'Dibatalkan'
        ];

        const { status } = req.body;

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: 'Status pesanan tidak valid.'
            });
        }

        const [result] = await pool.execute<ResultSetHeader>(
            'UPDATE orders SET status = ? WHERE id = ?',
            [status, Number(req.params.id)]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Pesanan tidak ditemukan.'
            });
        }

        return res.json({
            message: 'Status pesanan berhasil diperbarui.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal memperbarui status pesanan.'
        });
    }
}