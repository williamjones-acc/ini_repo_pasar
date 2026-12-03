import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
    user?: {
        id: number;
        role: 'admin' | 'user';
    };
}

export function authMiddleware(
    req: AuthRequest,
    res: Response,
    next: NextFunction
) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization?.startsWith('Bearer ')) {
            return res.status(401).json({
                message: 'Token tidak ditemukan.'
            });
        }

        const token = authorization.split(' ')[1];
        const secret = process.env.JWT_SECRET;

        if (!secret) {
            return res.status(500).json({
                message: 'JWT_SECRET belum diatur.'
            });
        }

        const decoded = jwt.verify(token, secret) as {
            id: number;
            role: 'admin' | 'user';
        };

        req.user = {
            id: decoded.id,
            role: decoded.role
        };

        next();
    } catch {
        return res.status(401).json({
            message: 'Token tidak valid atau sudah kedaluwarsa.'
        });
    }
}

export function adminOnly(
    req: AuthRequest,
    res: Response,
    next: NextFunction
) {
    if (req.user?.role !== 'admin') {
        return res.status(403).json({
            message: 'Akses hanya untuk admin.'
        });
    }

    next();
}