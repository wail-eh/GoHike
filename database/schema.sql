-- The table we will use for users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    username TEXT,
    email TEXT,
    "passwordHash" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    gender TEXT,
    birthday DATE
);

CREATE TABLE IF NOT EXISTS guides (
    id UUID PRIMARY KEY,
    "authorId" UUID NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    location TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP DEFAULT NOW(),
    route JSONB NOT NULL
);

