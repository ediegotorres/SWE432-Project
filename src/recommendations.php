<?php
declare(strict_types=1);

function jaccardSimilarity(array $firstGenres, array $secondGenres): float
{
    $allGenres = array_unique(array_merge($firstGenres, $secondGenres));
    if (!$allGenres) {
        return 0.0;
    }

    // Compare the shared genres with all distinct genres across both movies.
    $sharedGenres = array_intersect(array_unique($firstGenres), $secondGenres);
    return count($sharedGenres) / count($allGenres);
}

function recommendMovies(array $movies): array
{
    $favorites = array_filter($movies, static fn(array $movie): bool => $movie['favorite']);
    $favoriteCount = count($favorites);
    if ($favoriteCount === 0) {
        return [];
    }

    $recommendations = [];
    foreach ($movies as $movie) {
        if ($movie['favorite']) {
            continue;
        }

        // Every saved movie contributes equally to the final percentage.
        $totalSimilarity = 0.0;
        foreach ($favorites as $favorite) {
            $totalSimilarity += jaccardSimilarity($movie['genres'], $favorite['genres']);
        }
        $movie['score'] = 100 * $totalSimilarity / $favoriteCount;
        $recommendations[] = $movie;
    }

    usort($recommendations, static function (array $first, array $second): int {
        $scoreOrder = $second['score'] <=> $first['score'];
        if ($scoreOrder !== 0) {
            return $scoreOrder;
        }

        $titleOrder = strcasecmp($first['title'], $second['title']);
        return $titleOrder !== 0 ? $titleOrder : $first['id'] <=> $second['id'];
    });

    return $recommendations;
}
