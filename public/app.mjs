import { planMarathon } from './knapsack.mjs';

// Page elements and current state

const byId = (id) => document.getElementById(id);
const filters = byId('filters');
const auth = byId('auth');
const authForm = byId('auth-form');
let session = {};
let savedOnly = false;
let page = 1;
let pages = 1;
let catalogRequest = 0;
let recommendationRequest = 0;
let recommendations = [];
let registerMode = false;
let pendingChanges = 0;

// Shared request and display functions

// All browser requests use the same JSON endpoint. POST requests include the session token.
async function requestApi(action, params = {}, body) {
    const query = new URLSearchParams({ action, ...params });
    const options = body === undefined ? {} : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf ?? '' },
        body: JSON.stringify(body),
    };
    const response = await fetch('api.php?' + query, options);
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error ?? 'The request failed.');
    }
    return data;
}

function showMessage(id, message) {
    const element = byId(id);
    element.textContent = message;
    element.hidden = !message;
}

function element(tag, content, className) {
    const node = document.createElement(tag);
    node.textContent = content;
    if (className) {
        node.className = className;
    }
    return node;
}

// Catalog

function movieRow(movie) {
    const row = element('li', '', 'movie');
    const info = element('div', '');
    const details = [movie.release_year, movie.duration + ' min', ...movie.genres].join(' · ');
    info.append(element('strong', movie.title), element('p', details, 'muted'));
    const button = element('button', movie.favorite ? 'Remove' : 'Save', 'outline');
    button.type = 'button';
    const action = movie.favorite ? 'Remove from watchlist: ' : 'Save to watchlist: ';
    button.setAttribute('aria-label', action + movie.title);
    button.addEventListener('click', () => changeFavorite(movie, button));
    row.append(info, button);
    return row;
}

async function loadCatalog() {
    // Ignore older results if the user starts a new search while one is loading.
    const requestId = ++catalogRequest;
    byId('pagination').hidden = true;
    byId('movies').replaceChildren();
    showMessage('catalog-status', 'Loading movies…');
    try {
        const query = {
            q: filters.elements.q.value,
            genre: filters.elements.genre.value,
            page,
            saved: savedOnly ? '1' : '0',
        };
        const data = await requestApi('catalog', query);
        if (requestId !== catalogRequest) {
            return;
        }

        page = data.page;
        pages = data.pages;
        byId('movies').replaceChildren(...data.movies.map(movieRow));
        const emptyMessage = savedOnly && !filters.elements.q.value && !filters.elements.genre.value
            ? 'Your watchlist is empty.' : 'No movies match your search.';
        showMessage('catalog-status', data.total ? data.total + (data.total === 1 ? ' movie' : ' movies') : emptyMessage);
        byId('page-label').textContent = 'Page ' + page + ' of ' + pages;
        byId('previous').disabled = page <= 1;
        byId('next').disabled = page >= pages;
        byId('pagination').hidden = pages <= 1;
    } catch (error) {
        if (requestId === catalogRequest) {
            showMessage('catalog-status', error.message);
        }
    }
}

// Recommendations and the marathon lineup

function compactRow(title, detail, style) {
    const row = element('li', '');
    row.append(element('span', title), element('span', detail, style));
    return row;
}

async function loadRecommendations() {
    // Watchlist edits can overlap. Only the latest refresh should update the planner.
    const requestId = ++recommendationRequest;
    recommendations = [];
    byId('plan-button').disabled = true;
    byId('recommendations').replaceChildren();
    byId('lineup').replaceChildren();
    showMessage('plan-status', '');
    if (!session.username) {
        showMessage('recommendations-status', 'Sign in and save movies to see your matches.');
        return;
    }
    showMessage('recommendations-status', 'Finding matches…');
    try {
        const data = await requestApi('recommendations');
        if (requestId !== recommendationRequest) {
            return;
        }
        recommendations = data.movies.filter((movie) => movie.score > 0);
        showMessage('recommendations-status', recommendations.length ? '' : 'Save a movie to find matches with shared genres.');
        byId('recommendations').replaceChildren(...recommendations.slice(0, 5).map((movie) =>
            compactRow(movie.title, Math.round(movie.score) + '% match', 'score')));
        byId('plan-button').disabled = recommendations.length === 0;
    } catch (error) {
        if (requestId === recommendationRequest) {
            showMessage('recommendations-status', error.message);
        }
    }
}

// Watchlist and account

function refresh() {
    return Promise.all([loadCatalog(), loadRecommendations()]);
}

async function changeFavorite(movie, button) {
    if (!session.username) {
        openAuth();
        return;
    }
    // Keep sign-out disabled until all pending saves and removals finish.
    pendingChanges++;
    byId('account-button').disabled = true;
    button.disabled = true;
    showMessage('notice', '');
    try {
        await requestApi('favorite', {}, { movieId: movie.id, favorite: !movie.favorite });
        showMessage('notice', movie.favorite ? 'Removed ' + movie.title + '.' : 'Saved ' + movie.title + '.');
        await refresh();
    } catch (error) {
        button.disabled = false;
        showMessage('notice', error.message);
    } finally {
        pendingChanges--;
        byId('account-button').disabled = pendingChanges > 0;
    }
}

function setView(watchlist) {
    savedOnly = watchlist;
    page = 1;
    byId('browse').setAttribute('aria-pressed', String(!watchlist));
    byId('watchlist').setAttribute('aria-pressed', String(watchlist));
}

function setSession(data) {
    session = data;
    showMessage('username', data.username);
    byId('account-button').textContent = data.username ? 'Sign out' : 'Sign in';
    showMessage('notice', '');
}

function setAuthMode(register) {
    registerMode = register;
    const label = register ? 'Create account' : 'Sign in';
    byId('auth-title').textContent = label;
    byId('auth-submit').textContent = label;
    byId('auth-mode').textContent = register ? 'Back to sign in' : 'Create an account';
    authForm.elements.password.autocomplete = register ? 'new-password' : 'current-password';
    showMessage('auth-error', '');
}

function openAuth() {
    authForm.reset();
    setAuthMode(false);
    auth.showModal();
}

byId('account-button').addEventListener('click', async () => {
    if (!session.username) {
        openAuth();
        return;
    }
    byId('account-button').disabled = true;
    try {
        setSession(await requestApi('logout', {}, {}));
        setView(false);
        await refresh();
    } catch (error) {
        showMessage('notice', error.message);
    } finally {
        byId('account-button').disabled = false;
    }
});
byId('close-auth').addEventListener('click', () => auth.close());
byId('auth-mode').addEventListener('click', () => setAuthMode(!registerMode));
auth.addEventListener('cancel', (event) => {
    if (byId('auth-submit').disabled) {
        event.preventDefault();
    }
});
authForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const controls = ['auth-submit', 'auth-mode', 'close-auth'].map(byId);
    controls.forEach((control) => { control.disabled = true; });
    showMessage('auth-error', '');
    try {
        const action = registerMode ? 'register' : 'login';
        const credentials = Object.fromEntries(new FormData(authForm));
        const data = await requestApi(action, {}, credentials);
        setSession(data);
        auth.close();
        authForm.reset();
        await refresh();
    } catch (error) {
        showMessage('auth-error', error.message);
    } finally {
        controls.forEach((control) => { control.disabled = false; });
    }
});

// Search, pagination, and planner controls

byId('browse').addEventListener('click', () => {
    setView(false);
    loadCatalog();
});
byId('watchlist').addEventListener('click', () => {
    if (!session.username) {
        openAuth();
        return;
    }
    setView(true);
    loadCatalog();
});
filters.addEventListener('submit', (event) => {
    event.preventDefault();
    page = 1;
    loadCatalog();
});
filters.elements.genre.addEventListener('change', () => filters.requestSubmit());
byId('previous').addEventListener('click', () => {
    if (page > 1) {
        page--;
        loadCatalog();
    }
});
byId('next').addEventListener('click', () => {
    if (page < pages) {
        page++;
        loadCatalog();
    }
});

byId('planner').addEventListener('submit', (event) => {
    event.preventDefault();
    const minutes = event.currentTarget.elements.minutes.valueAsNumber;
    const plan = planMarathon(recommendations, minutes);
    byId('lineup').replaceChildren(...plan.movies.map((movie) =>
        compactRow(movie.title, movie.duration + ' min', 'muted')));
    if (!plan.movies.length) {
        showMessage('plan-status', 'None of your matches fit in that time.');
        return;
    }
    const hours = Math.floor(plan.total / 60);
    const runtime = hours ? hours + 'h ' + (plan.total % 60) + 'm' : plan.total + ' min';
    showMessage('plan-status', 'Total runtime · ' + runtime + ' · ' + (minutes - plan.total) + ' min free');
});

// Load the session before showing any account-specific data.
async function initialize() {
    byId('account-button').disabled = true;
    try {
        setSession(await requestApi('session'));
    } catch (error) {
        showMessage('notice', error.message);
    } finally {
        byId('account-button').disabled = false;
    }

    await Promise.all([
        refresh(),
        requestApi('genres').then(({ genres }) => {
            filters.elements.genre.append(...genres.map((genre) => new Option(genre, genre)));
        }).catch((error) => showMessage('notice', error.message)),
    ]);
}
initialize();
