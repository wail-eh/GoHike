-- The table we will use for users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    username TEXT NOT NULL CONSTRAINT users_username_unique UNIQUE,
    email TEXT NOT NULL CONSTRAINT users_email_unique UNIQUE,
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
    "createdAt" TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS followers (
    "followerId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    "followingId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY ("followerId", "followingId"),

    CHECK ("followerId" <> "followingId")
);
