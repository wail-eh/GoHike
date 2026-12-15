import pool from '../database';

// the data we need to make a new review
export interface NewReview {
    guideId: string;
    authorId: string;
    rating: number;
    content: string;
}

// a reply under a review with the name of its author
export interface Reply {
    id: string;
    reviewId: string;
    authorId: string;
    content: string;
    createdAt: Date;
    authorUsername: string;
}

// a review like it comes out of the database with its author name and replies
export interface Review extends NewReview {
    id: string;
    createdAt: Date;
    authorUsername: string;
    replies?: Reply[];
}

export class ReviewModel {
    // adds a new review to the database
    async create(input: NewReview) {
        await pool.query(
            `INSERT INTO reviews (id, "guideId", "authorId", rating, content)
             VALUES ($1, $2, $3, $4, $5)`,
            [crypto.randomUUID(), input.guideId, input.authorId, input.rating, input.content]
        );
    }

    // gets all reviews of a guide newest first and puts the replies inside each review
    async findByGuide(guideId: string) {
        const reviewsResult = await pool.query<Review>(
            `SELECT reviews.*, users.username AS "authorUsername"
             FROM reviews JOIN users ON reviews."authorId" = users.id
             WHERE reviews."guideId" = $1
             ORDER BY reviews."createdAt" DESC`,
            [guideId]
        );

        const repliesResult = await pool.query<Reply>(
            `SELECT review_replies.*, users.username AS "authorUsername"
             FROM review_replies
             JOIN users ON review_replies."authorId" = users.id
             JOIN reviews ON review_replies."reviewId" = reviews.id
             WHERE reviews."guideId" = $1
             ORDER BY review_replies."createdAt" ASC`,
            [guideId]
        );

        const reviews = reviewsResult.rows;
        reviews.forEach(review => {
            review.replies = repliesResult.rows.filter(reply => reply.reviewId === review.id);
        });
        return reviews;
    }

    // gets one review by its id or null if it does not exist
    async findById(id: string) {
        const result = await pool.query<Review>(
            `SELECT reviews.*, users.username AS "authorUsername"
             FROM reviews JOIN users ON reviews."authorId" = users.id
             WHERE reviews.id::text = $1`,
            [id]
        );
        return result.rows[0] || null;
    }

    // changes the rating and the text of a review
    async update(id: string, rating: number, content: string) {
        await pool.query(
            `UPDATE reviews SET rating = $1, content = $2 WHERE id = $3`,
            [rating, content, id]
        );
    }

    // deletes a review and its replies are deleted too because of the cascade
    async delete(id: string) {
        await pool.query(`DELETE FROM reviews WHERE id = $1`, [id]);
    }

    // adds a reply under a review
    async addReply(reviewId: string, authorId: string, content: string) {
        await pool.query(
            `INSERT INTO review_replies (id, "reviewId", "authorId", content)
             VALUES ($1, $2, $3, $4)`,
            [crypto.randomUUID(), reviewId, authorId, content]
        );
    }

    // gets the average rating and the number of reviews of a guide
    // the average is null when the guide has no reviews yet
    async getSummary(guideId: string) {
        const result = await pool.query(
            `SELECT ROUND(AVG(rating), 1) AS average, COUNT(*) AS count
             FROM reviews
             WHERE "guideId" = $1`,
            [guideId]
        );
        const row = result.rows[0];
        return {
            average: row.average === null ? null : Number(row.average),
            count: Number(row.count)
        };
    }

    // checks if a user already wrote a review for this guide
    async hasReviewed(guideId: string, authorId: string) {
        const result = await pool.query(
            `SELECT id FROM reviews WHERE "guideId" = $1 AND "authorId" = $2`,
            [guideId, authorId]
        );
        return result.rows.length > 0;
    }
}