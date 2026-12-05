import pool from '../database';
import type { GuideRoute } from './route.model';

export interface NewGuide {
    authorId: string;
    title: string;
    description: string;
    location: string;
    difficulty: string;
    durationMinutes: number;
    // the creation form can omit this until it sends a validated route
    route?: GuideRoute | null;
}

export interface Guide extends NewGuide {
    id: string;
    createdAt: Date;
    authorUsername: string;
    route: GuideRoute | null;
}

export class GuideModel {
    async create(input: NewGuide) {
        const result = await pool.query<{ id: string }>(
            `INSERT INTO guides (id, "authorId", title, description, location, difficulty, "durationMinutes", route)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING id`,
            [crypto.randomUUID(), input.authorId, input.title, input.description,
                input.location, input.difficulty, input.durationMinutes, input.route]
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
}