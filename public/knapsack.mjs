export function planMarathon(movies, minutes) {
    // Row i stores the best scores using only the first i movies.
    const bestScores = [new Float64Array(minutes + 1)];

    for (const movie of movies) {
        const previousRow = bestScores[bestScores.length - 1];
        const currentRow = previousRow.slice();

        for (let budget = movie.duration; budget <= minutes; budget++) {
            const skipMovie = previousRow[budget];
            // Read from the previous row so the current movie can only be picked once.
            const takeMovie = previousRow[budget - movie.duration] + movie.score;
            currentRow[budget] = Math.max(skipMovie, takeMovie);
        }

        bestScores.push(currentRow);
    }

    // Walk backward to find which movies improved the score at the remaining budget.
    const selectedMovies = [];
    let remaining = minutes;
    for (let row = movies.length; row > 0; row--) {
        if (bestScores[row][remaining] > bestScores[row - 1][remaining]) {
            const movie = movies[row - 1];
            selectedMovies.push(movie);
            remaining -= movie.duration;
        }
    }

    return { movies: selectedMovies.reverse(), total: minutes - remaining };
}
