import type { Request, Response } from 'express';
import pool from '../config/database.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import fs from 'fs';
import path from 'path';

interface ProductRow extends RowDataPacket {
    id: string;
    name: string;
    short: string | null;
    unit: string | null;
    weight: string | null;
    price: number;
    category_id: number;
    stall_id: number;
    description: string | null;
    image_url: string | null;
    stock: number;
    is_active: number;
}

function imageUrl(req: Request, filename: string) {
    return `${req.protocol}://${req.get('host')}/uploads/${filename}`;
}

function removeOldImage(imageUrlValue: string | null) {
    if (!imageUrlValue) return;

    const filename = path.basename(imageUrlValue);
    const filePath = path.join(process.cwd(), 'uploads', filename);

    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
}

export async function getProducts(req: Request, res: Response) {
    try {
        const { category, stall, search } = req.query;

        let sql = `
            SELECT
                p.*,
                c.nama_category AS category_name,
                s.name AS stall_name,
                s.market AS stall_market
            FROM products p
            INNER JOIN categories c
                ON c.id_category = p.category_id
            INNER JOIN stalls s
                ON s.id = p.stall_id
            WHERE p.is_active = 1
        `;

        const params: any[] = [];

        if (category) {
            sql += ' AND p.category_id = ?';
            params.push(Number(category));
        }

        if (stall) {
            sql += ' AND p.stall_id = ?';
            params.push(Number(stall));
        }

        if (search) {
            sql += ' AND p.name LIKE ?';
            params.push(`%${String(search)}%`);
        }

        sql += ' ORDER BY p.created_at DESC';

        const [rows] = await pool.execute<ProductRow[]>(sql, params);

        return res.json({
            data: rows
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil produk.'
        });
    }
}

export async function getProductById(req: Request, res: Response) {
    try {
        const [rows] = await pool.execute<ProductRow[]>(
            `SELECT
                p.*,
                c.nama_category AS category_name,
                s.name AS stall_name,
                s.market AS stall_market
             FROM products p
             INNER JOIN categories c
                ON c.id_category = p.category_id
             INNER JOIN stalls s
                ON s.id = p.stall_id
             WHERE p.id = ? AND p.is_active = 1
             LIMIT 1`,
            [req.params.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Produk tidak ditemukan.'
            });
        }

        return res.json({
            data: rows[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil detail produk.'
        });
    }
}

export async function createProduct(req: Request, res: Response) {
    try {
        const {
            id,
            name,
            short,
            unit,
            weight,
            price,
            category_id,
            stall_id,
            description,
            stock,
            image_url
        } = req.body;

        if (
            !id || !name ||
            price === undefined ||
            !category_id || !stall_id ||
            stock === undefined
        ) {
            return res.status(400).json({
                message: 'ID, nama, harga, kategori, lapak, dan stok wajib diisi.'
            });
        }

        const finalImage = req.file
            ? imageUrl(req, req.file.filename)
            : (image_url || null);

        await pool.execute<ResultSetHeader>(
            `INSERT INTO products (
                id, name, short, unit, weight, price,
                category_id, stall_id, description,
                image_url, stock, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [
                id,
                name,
                short || null,
                unit || null,
                weight || null,
                Number(price),
                Number(category_id),
                Number(stall_id),
                description || null,
                finalImage,
                Number(stock)
            ]
        );

        return res.status(201).json({
            message: 'Produk berhasil ditambahkan.'
        });
    } catch (error: any) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'ID produk sudah digunakan.'
            });
        }

        console.error(error);
        return res.status(500).json({
            message: 'Gagal menambahkan produk.'
        });
    }
}

export async function updateProduct(req: Request, res: Response) {
    try {
        const id = req.params.id;

        const [existing] = await pool.execute<ProductRow[]>(
            'SELECT * FROM products WHERE id = ? LIMIT 1',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                message: 'Produk tidak ditemukan.'
            });
        }

        const old = existing[0];
        const body = req.body;

        const finalImage = req.file
            ? imageUrl(req, req.file.filename)
            : (body.image_url ?? old.image_url);

        if (req.file) {
            removeOldImage(old.image_url);
        }

        await pool.execute(
            `UPDATE products SET
                name = ?,
                short = ?,
                unit = ?,
                weight = ?,
                price = ?,
                category_id = ?,
                stall_id = ?,
                description = ?,
                image_url = ?,
                stock = ?,
                is_active = ?
             WHERE id = ?`,
            [
                body.name ?? old.name,
                body.short ?? old.short,
                body.unit ?? old.unit,
                body.weight ?? old.weight,
                Number(body.price ?? old.price),
                Number(body.category_id ?? old.category_id),
                Number(body.stall_id ?? old.stall_id),
                body.description ?? old.description,
                finalImage,
                Number(body.stock ?? old.stock),
                body.is_active === undefined
                    ? old.is_active
                    : Number(body.is_active),
                id
            ]
        );

        return res.json({
            message: 'Produk berhasil diperbarui.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal memperbarui produk.'
        });
    }
}

export async function deleteProduct(req: Request, res: Response) {
    try {
        const [rows] = await pool.execute<ProductRow[]>(
            'SELECT image_url FROM products WHERE id = ? LIMIT 1',
            [req.params.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Produk tidak ditemukan.'
            });
        }

        await pool.execute(
            'UPDATE products SET is_active = 0 WHERE id = ?',
            [req.params.id]
        );

        return res.json({
            message: 'Produk berhasil dinonaktifkan.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal menghapus produk.'
        });
    }
}