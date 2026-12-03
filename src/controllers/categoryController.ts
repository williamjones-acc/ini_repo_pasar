import type { Request, Response } from 'express';
import pool from '../config/database.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';

interface CategoryRow extends RowDataPacket {
    id_category: number;
    nama_category: string;
}

export async function getCategories(_req: Request, res: Response) {
    try {
        const [rows] = await pool.execute<CategoryRow[]>(
            `SELECT id_category, nama_category
             FROM categories
             ORDER BY nama_category ASC`
        );

        return res.json({
            data: rows
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil kategori.'
        });
    }
}

export async function createCategory(req: Request, res: Response) {
    try {
        const { nama_category } = req.body;

        if (!nama_category?.trim()) {
            return res.status(400).json({
                message: 'Nama kategori wajib diisi.'
            });
        }

        const [result] = await pool.execute<ResultSetHeader>(
            'INSERT INTO categories (nama_category) VALUES (?)',
            [nama_category.trim()]
        );

        return res.status(201).json({
            message: 'Kategori berhasil ditambahkan.',
            data: {
                id_category: result.insertId,
                nama_category: nama_category.trim()
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal menambahkan kategori.'
        });
    }
}

export async function updateCategory(req: Request, res: Response) {
    try {
        const id = Number(req.params.id);
        const { nama_category } = req.body;

        if (!Number.isInteger(id) || !nama_category?.trim()) {
            return res.status(400).json({
                message: 'ID dan nama kategori wajib valid.'
            });
        }

        const [result] = await pool.execute<ResultSetHeader>(
            `UPDATE categories
             SET nama_category = ?
             WHERE id_category = ?`,
            [nama_category.trim(), id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Kategori tidak ditemukan.'
            });
        }

        return res.json({
            message: 'Kategori berhasil diperbarui.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal memperbarui kategori.'
        });
    }
}

export async function deleteCategory(req: Request, res: Response) {
    try {
        const id = Number(req.params.id);

        const [result] = await pool.execute<ResultSetHeader>(
            'DELETE FROM categories WHERE id_category = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Kategori tidak ditemukan.'
            });
        }

        return res.json({
            message: 'Kategori berhasil dihapus.'
        });
    } catch (error: any) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Kategori masih digunakan oleh produk.'
            });
        }

        console.error(error);
        return res.status(500).json({
            message: 'Gagal menghapus kategori.'
        });
    }
}