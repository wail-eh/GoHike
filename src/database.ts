import * as dotenv from 'dotenv'; // for .env file
import { Pool } from 'pg';

dotenv.config(); // load .env vars

const pool = new Pool({
    user: process.env.DBUSER,
    host: process.env.DBHOST,
    database: process.env.DBNAME,
    password: process.env.DBPASSWORD,
    port: Number(process.env.DBPORT)
})

export default pool; // export the pool so it can be used