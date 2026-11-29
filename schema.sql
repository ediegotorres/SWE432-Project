CREATE TABLE IF NOT EXISTS users (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username varchar(30) NOT NULL UNIQUE,
    password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS movies (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL,
    release_year integer NOT NULL CHECK (release_year >= 1888),
    duration integer NOT NULL CHECK (duration > 0),
    UNIQUE (title, release_year)
);
CREATE TABLE IF NOT EXISTS genres (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS movie_genres (
    movie_id integer REFERENCES movies ON DELETE CASCADE,
    genre_id integer REFERENCES genres ON DELETE CASCADE,
    PRIMARY KEY (movie_id, genre_id)
);
CREATE TABLE IF NOT EXISTS favorites (
    user_id integer REFERENCES users ON DELETE CASCADE,
    movie_id integer REFERENCES movies ON DELETE CASCADE,
    PRIMARY KEY (user_id, movie_id)
);
CREATE INDEX IF NOT EXISTS movie_genres_by_genre ON movie_genres (genre_id, movie_id);
CREATE INDEX IF NOT EXISTS favorites_by_movie ON favorites (movie_id);
