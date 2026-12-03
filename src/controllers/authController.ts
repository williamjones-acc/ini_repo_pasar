import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/database.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';

interface UserRow extends RowDataPacket {
    id: number;
    name: string;
    email: string;
    password: string;
    role: 'admin' | 'user';
}

export async function register(req: Request, res: Response) {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: 'Nama, email, dan password wajib diisi.'
            });
        }

        if (String(password).length < 8) {
            return res.status(400).json({
                message: 'Password minimal 8 karakter.'
            });
        }

        const [existing] = await pool.execute<UserRow[]>(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                message: 'Email sudah digunakan.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await pool.execute<ResultSetHeader>(
            `INSERT INTO users (name, email, password, role)
             VALUES (?, ?, ?, 'user')`,
            [name, email, hashedPassword]
        );

        return res.status(201).json({
            message: 'Registrasi berhasil.',
            user: {
                id: result.insertId,
                name,
                email,
                role: 'user'
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal melakukan registrasi.'
        });
    }
}

export async function login(req: Request, res: Response) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: 'Email dan password wajib diisi.'
            });
        }

        const [rows] = await pool.execute<UserRow[]>(
            'SELECT * FROM users WHERE email = ? LIMIT 1',
            [email]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                message: 'Email atau password salah.'
            });
        }

        const user = rows[0];
        const validPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!validPassword) {
            return res.status(401).json({
                message: 'Email atau password salah.'
            });
        }

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error('JWT_SECRET belum diatur.');
        }

        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            secret,
            { expiresIn: '7d' }
        );

        return res.status(200).json({
            message: 'Login berhasil.',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal melakukan login.'
        });
    }
}

export async function getProfile(req: Request, res: Response) {
    try {
        const userId = (req as any).user.id;

        const [rows] = await pool.execute<UserRow[]>(
            `SELECT id, name, email, role, created_at
             FROM users WHERE id = ? LIMIT 1`,
            [userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Pengguna tidak ditemukan.'
            });
        }

        return res.json({
            user: rows[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Gagal mengambil profil.'
        });
    }
}