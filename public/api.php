<?php
declare(strict_types=1);

require __DIR__ . '/../src/database.php';
require __DIR__ . '/../src/MovieRepository.php';
require __DIR__ . '/../src/recommendations.php';
require __DIR__ . '/../src/account.php';

final class ApiError extends RuntimeException
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

function sessionData(): array
{
    return ['username' => $_SESSION['username'] ?? null, 'csrf' => $_SESSION['csrf']];
}

function queryText(string $name): string
{
    $value = $_GET[$name] ?? '';
    if (!is_string($value) || strlen($value) > 200 || !preg_match('//u', $value) || str_contains($value, "\0")) {
        throw new ApiError(400, 'Invalid query parameter.');
    }
    return trim($value);
}

function readPostBody(): array
{
    // A POST needs the token issued to the current browser session.
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
        throw new ApiError(403, 'Your session changed. Reload the page and try again.');
    }

    // Read one byte past the limit so an oversized body can be rejected.
    $input = file_get_contents('php://input', length: 8193);
    if ($input === false || strlen($input) > 8192) {
        throw new ApiError(400, 'Invalid request body.');
    }
    $body = json_decode($input, true, flags: JSON_THROW_ON_ERROR);
    if (!is_array($body)) {
        throw new ApiError(400, 'Expected a JSON object.');
    }
    return $body;
}

function handleRequest(): array
{
    $endpoint = queryText('action');
    $method = $_SERVER['REQUEST_METHOD'];
    $routes = [
        'session' => 'GET', 'genres' => 'GET', 'catalog' => 'GET', 'recommendations' => 'GET',
        'register' => 'POST', 'login' => 'POST', 'logout' => 'POST', 'favorite' => 'POST',
    ];
    if (!isset($routes[$endpoint])) {
        throw new ApiError(404, 'Endpoint not found.');
    }
    if ($method !== $routes[$endpoint]) {
        header('Allow: ' . $routes[$endpoint]);
        throw new ApiError(405, 'Method not allowed.');
    }

    $userId = $_SESSION['userId'] ?? null;
    $body = $method === 'POST' ? readPostBody() : [];
    if ($endpoint === 'session') {
        return sessionData();
    }
    if ($endpoint === 'logout') {
        session_regenerate_id(true);
        $_SESSION = ['csrf' => bin2hex(random_bytes(32))];
        return sessionData();
    }

    $savedOnly = $endpoint === 'catalog' && queryText('saved') === '1';
    $requiresAccount = $savedOnly || in_array($endpoint, ['favorite', 'recommendations'], true);
    if ($requiresAccount && $userId === null) {
        throw new ApiError(401, 'Sign in to use your watchlist and recommendations.');
    }
    if ($endpoint === 'login' || $endpoint === 'register') {
        authenticate(connectDatabase(), $body, $endpoint === 'register');
        return sessionData();
    }

    // The catalog and recommendations can query the database at the same time.
    session_write_close();
    $movies = new MovieRepository(connectDatabase());
    if ($endpoint === 'genres') {
        return ['genres' => $movies->genres()];
    }
    if ($endpoint === 'catalog') {
        $page = filter_var(queryText('page') ?: '1', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($page === false) {
            throw new ApiError(400, 'Invalid page number.');
        }
        return $movies->catalog(queryText('q'), queryText('genre'), $page, $userId, $savedOnly);
    }
    if ($endpoint === 'recommendations') {
        return ['movies' => recommendMovies($movies->allForUser($userId))];
    }

    $movieId = $body['movieId'] ?? null;
    $favorite = $body['favorite'] ?? null;
    if (!is_int($movieId) || $movieId < 1 || $movieId > 2147483647 || !is_bool($favorite)) {
        throw new ApiError(422, 'A valid movie and watchlist status are required.');
    }
    if (!$movies->setFavorite($userId, $movieId, $favorite)) {
        throw new ApiError(404, 'Movie not found.');
    }
    return ['favorite' => $favorite];
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

try {
    ini_set('session.use_strict_mode', '1');
    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => getenv('RENDER') === 'true' || (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    ]);
    session_start();
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
    echo json_encode(handleRequest(), JSON_THROW_ON_ERROR);
} catch (ApiError $error) {
    http_response_code($error->status);
    echo json_encode(['error' => $error->getMessage()]);
} catch (JsonException) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid JSON request.']);
} catch (Throwable $error) {
    error_log((string) $error);
    http_response_code(500);
    echo json_encode(['error' => 'The server could not complete the request.']);
}
