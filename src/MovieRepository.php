<?php
declare(strict_types=1);

final class MovieRepository
{
    private const PAGE_SIZE = 8;

    public function __construct(private PDO $db) {}

    public function genres(): array
    {
        return $this->db->query('SELECT name FROM genres ORDER BY name')->fetchAll(PDO::FETCH_COLUMN);
    }

    public function catalog(string $search, string $genre, int $page, ?int $userId, bool $savedOnly): array
    {
        $where = [];
        $params = [];
        if ($search !== '') {
            $where[] = 'strpos(lower(m.title), lower(:search)) > 0';
            $params['search'] = $search;
        }
        if ($genre !== '') {
            $where[] = 'EXISTS (SELECT 1 FROM movie_genres mf JOIN genres gf ON gf.id = mf.genre_id
                WHERE mf.movie_id = m.id AND gf.name = :genre)';
            $params['genre'] = $genre;
        }
        if ($savedOnly) {
            $where[] = 'EXISTS (SELECT 1 FROM favorites f WHERE f.movie_id = m.id AND f.user_id = :saved)';
            $params['saved'] = $userId;
        }
        // Apply the same filters to the page count and the movie list.
        $filter = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $count = $this->db->prepare("SELECT count(*) FROM movies m$filter");
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        $pageSize = self::PAGE_SIZE;
        $pages = max(1, (int) ceil($total / $pageSize));
        // Removing the last movie on a page can make that page disappear.
        $page = min($page, $pages);
        $offset = ($page - 1) * $pageSize;
        return [
            'movies' => $this->selectMovies($userId, $filter, $params, " LIMIT $pageSize OFFSET $offset"),
            'page' => $page,
            'pages' => $pages,
            'total' => $total,
        ];
    }

    public function allForUser(int $userId): array
    {
        return $this->selectMovies($userId);
    }

    public function setFavorite(int $userId, int $movieId, bool $favorite): bool
    {
        $exists = $this->db->prepare('SELECT 1 FROM movies WHERE id = ?');
        $exists->execute([$movieId]);
        if (!$exists->fetchColumn()) {
            return false;
        }
        // Saving the same movie twice leaves one watchlist entry.
        $sql = $favorite
            ? 'INSERT INTO favorites (user_id, movie_id) VALUES (?, ?) ON CONFLICT DO NOTHING'
            : 'DELETE FROM favorites WHERE user_id = ? AND movie_id = ?';
        $this->db->prepare($sql)->execute([$userId, $movieId]);
        return true;
    }

    private function selectMovies(?int $userId, string $filter = '', array $params = [], string $limit = ''): array
    {
        $sql = "SELECT m.id, m.title, m.release_year, m.duration,
            EXISTS (SELECT 1 FROM favorites f WHERE f.movie_id = m.id AND f.user_id = :viewer) AS favorite,
            COALESCE((SELECT json_agg(g.name ORDER BY g.name) FROM movie_genres mg
                JOIN genres g ON g.id = mg.genre_id WHERE mg.movie_id = m.id), '[]'::json) AS genres
            FROM movies m$filter ORDER BY lower(m.title), m.release_year, m.id$limit";
        $query = $this->db->prepare($sql);
        $query->execute(['viewer' => $userId] + $params);
        $movies = $query->fetchAll(PDO::FETCH_ASSOC);
        foreach ($movies as $index => $movie) {
            $movies[$index]['id'] = (int) $movie['id'];
            $movies[$index]['duration'] = (int) $movie['duration'];
            $movies[$index]['genres'] = json_decode($movie['genres'], true, flags: JSON_THROW_ON_ERROR);
        }
        return $movies;
    }
}
