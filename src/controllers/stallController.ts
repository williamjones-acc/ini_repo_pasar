import type { Request, Response } from 'express';
import pool from '../config/database.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';

interface StallRow extends RowDataPacket {
    id: number;
    name: string;
    market: string;
    distance: string | null;
    rating: number | null;
    image_url: string | null;
}

export async function getStalls(_req: Request, res: Response) {
    try {
        const [rows] = await pool.execute<StallRow[]>(
            'SELECT * FROM stalls ORDER BY name ASC'
        );

        return res.json({ data: rows });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil data lapak.'
        });
    }
}

export async function createStall(req: Request, res: Response) {
    try {
        const { name, market, distance, rating, image_url } = req.body;

        if (!name || !market) {
            return res.status(400).json({
                message: 'Nama lapak dan lokasi wajib diisi.'
            });
        }

        const [result] = await pool.execute<ResultSetHeader>(
            `INSERT INTO stalls
                (name, market, distance, rating, image_url)
             VALUES (?, ?, ?, ?, ?)`,
            [
                name,
                market,
                distance || null,
                rating || null,
                image_url || null
            ]
        );

        return res.status(201).json({
            message: 'Lapak berhasil ditambahkan.',
            id: result.insertId
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal menambahkan lapak.'
        });
    }
}

export async function updateStall(req: Request, res: Response) {
    try {
        const { name, market, distance, rating, image_url } = req.body;

        const [result] = await pool.execute<ResultSetHeader>(
            `UPDATE stalls SET
                name = ?,
                market = ?,
                distance = ?,
                rating = ?,
                image_url = ?
             WHERE id = ?`,
            [
                name,
                market,
                distance || null,
                rating || null,
                image_url || null,
                Number(req.params.id)
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Lapak tidak ditemukan.'
            });
        }

        return res.json({
            message: 'Lapak berhasil diperbarui.'
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal memperbarui lapak.'
        });
    }
}

export async function deleteStall(req: Request, res: Response) {
    try {
        const [result] = await pool.execute<ResultSetHeader>(
            'DELETE FROM stalls WHERE id = ?',
            [Number(req.params.id)]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Lapak tidak ditemukan.'
            });
        }

        return res.json({
            message: 'Lapak berhasil dihapus.'
        });
    } catch (error: any) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Lapak masih digunakan oleh produk.'
            });
        }

        console.error(error);
        return res.status(500).json({
            message: 'Gagal menghapus lapak.'
        });
    }
}