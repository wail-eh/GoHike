import pool from '../database';
import { Guide } from './guide.model';


export class PlannedHikeModel {
    async plan(userId: string, guideId: string) {
        await pool.query(
            `INSERT INTO planned_hikes ('userId", "guideId")
            VALUES ($1, $2)`,
            [userId, guideId]
        )
    }




    async isPlanned(userId: string, guideId: string) {
        const result = await pool.query(
            `SELECT 1
            FROM planned_hikes WHERE "userId" = $1 AND "guideId = $2`,
            [userId, guideId]
        );
        return result.rows.length > 0;
    }

    async plannedByUser(userId: string) {
        const result = await pool.query(
            `SELECT "guideId"
            FROM planned_hikes 
            WHERE "userId" = $1
            ORDER BY "plannedAt" DESC, "guideId" `,
            [userId]
        );
        return result.rows;
    }
}
