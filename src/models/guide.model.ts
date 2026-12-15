import pool from '../database';
import type { GuideRoute } from './route.model';

// the data we need to make a new guide
export interface NewGuide {
    authorId: string;
    title: string;
    description: string;
    location: string;
    difficulty: string;
    durationMinutes: number;
    route: GuideRoute;
}

// a guide like it comes out of the database with its id date and author name
export interface Guide extends NewGuide {
    id: string;
    createdAt: Date;
    authorUsername: string;
    averageRating?: number | null;
    reviewCount?: number;
}

// the data i can change when i edit a guide
export interface GuideChanges {
    title: string;
    description: string;
    location: string;
    difficulty: string;
    durationMinutes: number;
}

export class GuideModel {
    // adds a new guide to the database and gives back its id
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
    // gets all guides with the name of their author newest first
    async findAll(authorId?: string) {
        const result = await pool.query<Guide>(
        `SELECT guides.*, users.username AS "authorUsername",
            (SELECT ROUND(AVG(rating), 1)::float 
            FROM reviews WHERE reviews."guideId" = guides.id) AS "averageRating",
            (SELECT COUNT(*)::int 
            FROM reviews WHERE reviews."guideId" = guides.id) AS "reviewCount"
        FROM guides JOIN users ON guides."authorId" = users.id
        WHERE ($1::uuid IS NULL OR guides."authorId" = $1::uuid)
        ORDER BY guides."createdAt" DESC`,
        [authorId ?? null]
        );
        return result.rows;
    }

    // gets the newest guides for the home page
    async findLatest(limit: number) {
        const result = await pool.query<Guide>(
        `SELECT guides.*, users.username AS "authorUsername",
            (SELECT ROUND(AVG(rating), 1)::float FROM reviews WHERE reviews."guideId" = guides.id) AS "averageRating",
            (SELECT COUNT(*)::int FROM reviews WHERE reviews."guideId" = guides.id) AS "reviewCount"
        FROM guides JOIN users ON guides."authorId" = users.id
        ORDER BY guides."createdAt" DESC
        LIMIT $1`,
            [limit]
        );
        return result.rows;
    }
    
    // gets one guide by its id or null if it does not exist
    async findById(id: string) {
        const result = await pool.query<Guide>(
            `SELECT guides.*, users.username AS "authorUsername"
             FROM guides JOIN users ON guides."authorId" = users.id
             WHERE guides.id::text = $1`,
            [id]
        );
        return result.rows[0] || null;
    }

    // changes the title description location difficulty and duration of a guide
    // the author and the date stay the same
    async update(id: string, changes: GuideChanges) {
        await pool.query(
            `UPDATE guides
             SET title = $1, description = $2, location = $3, difficulty = $4, "durationMinutes" = $5
             WHERE id = $6`,
            [changes.title, changes.description, changes.location, changes.difficulty, changes.durationMinutes, id]
        );
    }

    // finds the guides that match the text and the filters
    // an empty text or difficulty and a null duration mean no filter
    async search(text: string, difficulty: string, maxDuration: number | null) {
        const result = await pool.query<Guide>(
            `SELECT guides.*, users.username AS "authorUsername",
                (SELECT ROUND(AVG(rating), 1)::float FROM reviews WHERE reviews."guideId" = guides.id) AS "averageRating",
                (SELECT COUNT(*)::int FROM reviews WHERE reviews."guideId" = guides.id) AS "reviewCount"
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