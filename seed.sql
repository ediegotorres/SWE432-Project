-- Keep movie details and genre names together for easy catalog edits.
WITH catalog(title, release_year, duration, genres) AS (
    VALUES
        ('Arrival', 2016, 116, 'Drama,Sci-Fi'),
        ('Back to the Future', 1985, 116, 'Adventure,Comedy,Sci-Fi'),
        ('Blade Runner 2049', 2017, 164, 'Drama,Mystery,Sci-Fi'),
        ('Casablanca', 1942, 102, 'Drama,Romance'),
        ('Clue', 1985, 94, 'Comedy,Mystery'),
        ('Coco', 2017, 105, 'Adventure,Animation,Family'),
        ('Everything Everywhere All at Once', 2022, 139, 'Action,Comedy,Sci-Fi'),
        ('Fantastic Mr. Fox', 2009, 87, 'Adventure,Animation,Comedy'),
        ('Get Out', 2017, 104, 'Horror,Mystery,Thriller'),
        ('Groundhog Day', 1993, 101, 'Comedy,Fantasy,Romance'),
        ('Hidden Figures', 2016, 127, 'Drama,History'),
        ('Inception', 2010, 148, 'Action,Sci-Fi,Thriller'),
        ('Interstellar', 2014, 169, 'Adventure,Drama,Sci-Fi'),
        ('Jurassic Park', 1993, 127, 'Adventure,Sci-Fi,Thriller'),
        ('Knives Out', 2019, 130, 'Comedy,Mystery,Thriller'),
        ('La La Land', 2016, 128, 'Drama,Music,Romance'),
        ('Little Women', 2019, 135, 'Drama,Romance'),
        ('Mad Max: Fury Road', 2015, 120, 'Action,Adventure,Sci-Fi'),
        ('Moonlight', 2016, 111, 'Drama'),
        ('My Neighbor Totoro', 1988, 86, 'Animation,Family,Fantasy'),
        ('Ocean''s Eleven', 2001, 116, 'Crime,Thriller'),
        ('Paddington 2', 2017, 103, 'Adventure,Comedy,Family'),
        ('Parasite', 2019, 132, 'Drama,Thriller'),
        ('Rear Window', 1954, 112, 'Mystery,Thriller'),
        ('Spider-Man: Into the Spider-Verse', 2018, 117, 'Action,Adventure,Animation'),
        ('Spirited Away', 2001, 125, 'Adventure,Animation,Fantasy'),
        ('The Grand Budapest Hotel', 2014, 99, 'Comedy,Crime'),
        ('The Prestige', 2006, 130, 'Drama,Mystery,Thriller'),
        ('The Princess Bride', 1987, 98, 'Adventure,Comedy,Fantasy,Romance'),
        ('Whiplash', 2014, 107, 'Drama,Music')
)
SELECT * INTO TEMP TABLE seed_catalog FROM catalog;

INSERT INTO movies (title, release_year, duration)
SELECT title, release_year, duration FROM seed_catalog ON CONFLICT DO NOTHING;

INSERT INTO genres (name)
SELECT DISTINCT genre FROM seed_catalog CROSS JOIN LATERAL unnest(string_to_array(genres, ',')) AS tag(genre)
ON CONFLICT DO NOTHING;

INSERT INTO movie_genres (movie_id, genre_id)
SELECT m.id, g.id FROM seed_catalog s
JOIN movies m ON m.title = s.title AND m.release_year = s.release_year
CROSS JOIN LATERAL unnest(string_to_array(s.genres, ',')) AS tag(genre)
JOIN genres g ON g.name = tag.genre
ON CONFLICT DO NOTHING;

DROP TABLE seed_catalog;
