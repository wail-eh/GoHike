import pool from '../database';

export interface NewGuide {
    authorId: string;
    title: string;
    description: string;
    location: string;
    difficulty: string;
    durationMinutes: number;
}

export interface Guide extends NewGuide {
    id: string;
    createdAt: Date;
    authorUsername: string;
}

export class GuideModel {
    async create(input: NewGuide) {
        const result = await pool.query<{ id: string }>(
            `INSERT INTO guides (id, "authorId", title, description, location, difficulty, "durationMinutes")
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id`,
            [crypto.randomUUID(), input.authorId, input.title, input.description,
                input.location, input.difficulty, input.durationMinutes]
        );
        return result.rows[0].id;
    }

    async findAll() {
        const result = await pool.query<Guide>(
            `SELECT guides.*, users.username AS "authorUsername"
             FROM guides JOIN users ON guides."authorId" = users.id
             ORDER BY guides."createdAt" DESC`
        );
        return result.rows;
    }

    async findById(id: string) {
        const result = await pool.query<Guide>(
            `SELECT guides.*, users.username AS "authorUsername"
             FROM guides JOIN users ON guides."authorId" = users.id
             WHERE guides.id::text = $1`,
            [id]
        );
        return result.rows[0] || null;
    }

    async search(text: string, difficulty: string, maxDuration: number | null) {
        const result = await pool.query<Guide>(
            `SELECT guides.*, users.username AS "authorUsername"
             FROM guides JOIN users ON guides."authorId" = users.id
             WHERE (guides.title ILIKE $1 OR guides.description ILIKE $1 OR guides.location ILIKE $1)
               AND ($2 = '' OR guides.difficulty = $2)
               AND ($3::int IS NULL OR guides."durationMinutes" <= $3)
             ORDER BY guides."createdAt" DESC`,
            [`%${text}%`, difficulty, maxDuration]
        );
        return result.rows;
    }
}