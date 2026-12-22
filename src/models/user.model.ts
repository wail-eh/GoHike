import pool from '../database';

export type Gender = 'male' | 'female' | 'unspecified';

/** Data needed to create an account before its ID is generated.
 * @param {string} username - the account's username, which must be unique
 * @param {string} email - the account's email address, which must be unique
 * @param {string} passwordHash - the hashed (!) password for the account
 * @param {string | null} firstName - the account holder's first name (optional)
 * @param {string | null} lastName - the account holder's last name (optional)
 * @param {Gender | null} gender - the account holder's gender (optional)
 * @param {string | null} birthday - the account holder's birthday (optional)
 */
export interface NewUser {
    username: string;
    email: string;
    passwordHash: string;
    firstName?: string | null;
    lastName?: string | null;
    gender?: Gender | null;
    birthday?: string | null;
}

/** A store account includes its UUID. */
export interface User extends NewUser {
    id: string;
}

// We use double quotes to make sure the column names are case-sensitive (so they match the schema).
// We also cast the birthday to text so that it is returned as a string instead of a Date object.
const accountColumns = `id, username, email, "passwordHash", "firstName", "lastName", gender, birthday`;

export class UserModel {
    /** Create an account and insert into the database. The password should already be hashed */
    async create(input: NewUser) {
        const result = await pool.query<User>(
            `INSERT INTO users
                (id, username, email, "passwordHash", "firstName", "lastName", gender, birthday)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING ${accountColumns}`,
             // query() needs the parameter values as an array
            [crypto.randomUUID(), // generate a UUID for the user
                input.username.trim().toLowerCase(),
                input.email.trim().toLowerCase(),
                input.passwordHash,
                input.firstName || null,
                input.lastName || null,
                input.gender || null,
                input.birthday || null]
        );
        return result.rows[0];
    }
    /**  Update the profile information of an account. Blanc fields are kept unchanged. */
    async updateUser(id: string, changes: { 
        email?: string | null,
        firstName?: string | null,
        lastName?: string | null,
        gender?: Gender | null,
        birthday?: string | null,
        profilePictureWebp?: Buffer | null
    },  
    password?: {
        oldHash: string | null,
        newHash: string | null
    }) {
        const result = await pool.query(
            `UPDATE users 
            SET email = COALESCE($1,email), 
                "firstName" = COALESCE($2, "firstName"), 
                "lastName" = COALESCE($3, "lastName"),
                gender = COALESCE($4, gender),
                birthday = COALESCE($5, birthday),
                "profilePictureWebp" = COALESCE($6::bytea, "profilePictureWebp"),
                "passwordHash" = COALESCE($8, "passwordHash")
            WHERE id = $7 AND ($9::text IS NULL OR "passwordHash" = $9)`,
            [
                changes.email?.trim().toLowerCase() || null,
                changes.firstName || null,
                changes.lastName || null,
                changes.gender || null,
                changes.birthday || null,
                changes.profilePictureWebp ?? null,
                id,
                password?.newHash ?? null,
                password?.oldHash ?? null
            ]
        );
        return result.rowCount === 1;
    }
        
    /** Find an account by UUID. */
    async findById(id: string) {
        const result = await pool.query<User>(
            `SELECT ${accountColumns} FROM users WHERE id = $1`, [id]
        );
        return result.rows[0] || null;
    }

    /** Find an account by username (case-insenstive). */
    async findByUsername(username: string) {
        const result = await pool.query<User>(
            `SELECT ${accountColumns} FROM users WHERE username = $1`, [username.trim().toLowerCase()]
        );
        return result.rows[0] || null;
    }

    /** Find an account by email address (case-insenstive). */
    async findByEmail(email: string) {
        const result = await pool.query<User>(
            `SELECT ${accountColumns} FROM users WHERE email = $1`, [email.trim().toLowerCase()]
        );
        return result.rows[0] || null;
    }

    
/** Find the profile picture associated with the user with following id. */
    async findProfilePicture(id: string): Promise<Buffer | null> {
        const result = await pool.query<{ profilePictureWebp: Buffer | null }>(
            `SELECT "profilePictureWebp" 
            FROM users 
            WHERE id = $1`,
            [id]
        );

        return result.rows[0]?.profilePictureWebp ?? null;
    }

}