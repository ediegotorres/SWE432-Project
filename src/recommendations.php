<?php
declare(strict_types=1);

function jaccardSimilarity(array $first, array $second): float
{
    $union = array_unique(array_merge($first, $second));
    return $union ? count(array_intersect(array_unique($first), $second)) / count($union) : 0.0;
}

function recommendMovies(array $movies): array
{
    $favorites = array_filter($movies, static fn(array $movie): bool => $movie['favorite']);
    if (!$favorites) {
        return [];
    }

    $recommendations = [];
    foreach ($movies as $movie) {
        if ($movie['favorite']) {
            continue;
        }
        $similarity = 0.0;
        foreach ($favorites as $favorite) {
            $similarity += jaccardSimilarity($movie['genres'], $favorite['genres']);
        }
        $movie['score'] = 100 * $similarity / count($favorites);
        $recommendations[] = $movie;
    }
    usort($recommendations, static fn(array $a, array $b): int =>
        ($b['score'] <=> $a['score']) ?: strcasecmp($a['title'], $b['title']) ?: ($a['id'] <=> $b['id']));
    return $recommendations;
}
