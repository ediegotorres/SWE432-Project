// dp[i][t] is the best score using the first i movies with at most t minutes.
export function planMarathon(movies, minutes) {
    const dp = [new Float64Array(minutes + 1)];
    for (const movie of movies) {
        const previous = dp.at(-1);
        const next = previous.slice();
        for (let time = movie.duration; time <= minutes; time++) {
            next[time] = Math.max(previous[time], previous[time - movie.duration] + movie.score);
        }
        dp.push(next);
    }

    const selected = [];
    let remaining = minutes;
    for (let i = movies.length; i > 0; i--) {
        if (dp[i][remaining] > dp[i - 1][remaining]) {
            const movie = movies[i - 1];
            selected.push(movie);
            remaining -= movie.duration;
        }
    }
    return { movies: selected.reverse(), total: minutes - remaining };
}
