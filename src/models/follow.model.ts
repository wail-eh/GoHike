import pool from '../database';

export class FollowModel {

     async countFollowers(userId: string): Promise<number> {
        const result = await pool.query(
            `SELECT COUNT(*) AS count 
            FROM followers
            WHERE "followingId" = $1`, 
            [userId]
        );

        return Number(result.rows[0].count);
    }

    async countFollowing(userId: string): Promise<number> {
        const result = await pool.query(
            `SELECT COUNT(*) AS count 
            FROM followers
            WHERE "followerId" = $1`, 
            [userId]
        );

        return Number(result.rows[0].count);
    }
}