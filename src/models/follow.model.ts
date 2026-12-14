import pool from '../database';

export class FollowModel {

    /** list of users that follows target user */
    async listFollowers(userId: string) {
        const result = await pool.query(
            `SELECT users.id, users.username
            FROM followers
            JOIN users ON users.id = followers."followerId"
            WHERE followers."followingId" = $1
            ORDER BY users.username`,
            [userId]
        );

        return result.rows;
    }

    /** list of users that target user follows */
    async listFollowing(userId: string) {
        const result = await pool.query(
            `SELECT users.id, users.username
            FROM followers
            JOIN users ON users.id = followers."followingId"
            WHERE followers."followerId" = $1
            ORDER BY users.username`,
            [userId]
        );

        return result.rows;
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