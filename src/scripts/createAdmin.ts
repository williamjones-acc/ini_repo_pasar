import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import readline from 'readline';
import pool from '../config/database.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';

dotenv.config();

const terminal = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question: string): Promise<string> {
    return new Promise(resolve => {
        terminal.question(question, answer => resolve(answer.trim()));
    });
}

async function main() {
    try {
        const name = await ask('Nama admin: ');
        const email = await ask('Email admin: ');
        const password = await ask('Password admin (minimal 8 karakter): ');

        if (!name || !email || password.length < 8) {
            throw new Error('Input tidak valid. Password minimal 8 karakter.');
        }

        const [existing] = await pool.execute<RowDataPacket[]>(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );

        if (existing.length > 0) {
            throw new Error('Email sudah terdaftar.');
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await pool.execute<ResultSetHeader>(
            `INSERT INTO users (name, email, password, role)
             VALUES (?, ?, ?, 'admin')`,
            [name, email, hashedPassword]
        );

        console.log('Akun admin berhasil dibuat.');
    } catch (error) {
        console.error(
            error instanceof Error ? error.message : error
        );
        process.exitCode = 1;
    } finally {
        terminal.close();
        await pool.end();
    }
}

main();