import pool from '../database';

export class FollowModel {
    /** counts a user's number of followers */
     async countFollowers(userId: string): Promise<number> {
        const result = await pool.query(
            `SELECT COUNT(*) AS count 
            FROM followers
            WHERE "followingId" = $1`, 
            [userId]
        );

        return Number(result.rows[0].count);
    }

    /** counts the number of users the given user follows */
    async countFollowing(userId: string): Promise<number> {
        const result = await pool.query(
            `SELECT COUNT(*) AS count 
            FROM followers
            WHERE "followerId" = $1`, 
            [userId]
        );

        return Number(result.rows[0].count);
    }

    /** predicate that checks if follower user, follows, following user */
    async isFollower(followerId: string, followingId: string): Promise<boolean> {
        const result = await pool.query(
            `SELECT 1 
            FROM followers 
            WHERE "followerId" = $1 AND "followingId" = $2`,
            [followerId, followingId]
        );
        return result.rows.length === 1;
        
    }

    /**set and unset follower relation in function of 'follow' boolean */
    async setFollowing(followerId: string, followingId: string, follow: boolean){
            /** if following, insert into table, if not, delete following relation from table */
            await pool.query(
                follow
                ? 
                    `INSERT INTO followers ("followerId", "followingId") 
                    VALUES ($1, $2)`
                :
                    `DELETE FROM followers
                    WHERE "followerId" = $1 AND "followingId" = $2`,
                
                [followerId, followingId]
            );
        }
    
    
    
}