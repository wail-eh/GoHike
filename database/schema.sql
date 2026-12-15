-- The table we will use for users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    username TEXT NOT NULL CONSTRAINT users_username_unique UNIQUE,
    email TEXT NOT NULL CONSTRAINT users_email_unique UNIQUE,
    "passwordHash" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    gender TEXT,
    birthday DATE,
    "profilePictureUrl" TEXT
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

CREATE TABLE IF NOT EXISTS followers (
    "followerId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    "followingId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY ("followerId", "followingId"),

    CHECK ("followerId" <> "followingId")
);

-- reviews that users write about a guide
CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY,
    "guideId" UUID NOT NULL REFERENCES guides(id) ON DELETE CASCADE,
    "authorId" UUID NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    content TEXT NOT NULL,
    "createdAt" TIMESTAMP DEFAULT NOW(),
    UNIQUE ("guideId", "authorId")
);

-- replies that users write under a review
CREATE TABLE IF NOT EXISTS review_replies (
    id UUID PRIMARY KEY,
    "reviewId" UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
    "authorId" UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    "createdAt" TIMESTAMP DEFAULT NOW()
);



CREATE TABLE IF NOT EXISTS planned_hikes (
    "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    "guideId" UUID NOT NULL REFERENCES guides(id) ON DELETE CASCADE,
    "plannedAt" TIMESTAMP DEFAULT NOW,
    PRIMARY KEY ("userId", "guideId")
)