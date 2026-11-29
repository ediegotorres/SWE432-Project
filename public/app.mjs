import { planMarathon } from './knapsack.mjs';

const $ = (id) => document.getElementById(id);
const filters = $('filters');
const auth = $('auth');
const authForm = $('auth-form');
let session = {};
let savedOnly = false;
let page = 1;
let pages = 1;
let catalogRequest = 0;
let recommendationRequest = 0;
let recommendations = [];
let registerMode = false;
let pendingChanges = 0;

async function api(action, params = {}, body) {
    const query = new URLSearchParams({ action, ...params });
    const options = body === undefined ? {} : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf ?? '' },
        body: JSON.stringify(body),
    };
    const response = await fetch('api.php?' + query, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? 'The request failed.');
    return data;
}

function showMessage(id, message) {
    const element = $(id);
    element.textContent = message;
    element.hidden = !message;
}

function element(tag, content, className) {
    const node = document.createElement(tag);
    node.textContent = content;
    if (className) node.className = className;
    return node;
}

function movieRow(movie) {
    const row = element('li', '', 'movie');
    const info = element('div', '');
    info.append(element('strong', movie.title), element('p',
        [movie.release_year, movie.duration + ' min', ...movie.genres].join(' · '), 'muted'));
    const button = element('button', movie.favorite ? 'Remove' : 'Save', 'outline');
    button.type = 'button';
    button.setAttribute('aria-label', (movie.favorite ? 'Remove from watchlist: ' : 'Save to watchlist: ') + movie.title);
    button.addEventListener('click', () => changeFavorite(movie, button));
    row.append(info, button);
    return row;
}

async function loadCatalog() {
    const request = ++catalogRequest;
    $('pagination').hidden = true;
    $('movies').replaceChildren();
    showMessage('catalog-status', 'Loading movies…');
    try {
        const data = await api('catalog', {
            ...Object.fromEntries(new FormData(filters)), page, saved: savedOnly ? '1' : '0',
        });
        if (request !== catalogRequest) return;

        page = data.page;
        pages = data.pages;
        $('movies').replaceChildren(...data.movies.map(movieRow));
        const emptyMessage = savedOnly && !filters.elements.q.value && !filters.elements.genre.value
            ? 'Your watchlist is empty.' : 'No movies match your search.';
        showMessage('catalog-status', data.total ? data.total + (data.total === 1 ? ' movie' : ' movies') : emptyMessage);
        $('page-label').textContent = 'Page ' + page + ' of ' + pages;
        $('previous').disabled = page <= 1;
        $('next').disabled = page >= pages;
        $('pagination').hidden = pages <= 1;
    } catch (error) {
        if (request === catalogRequest) showMessage('catalog-status', error.message);
    }
}

function compactRow(title, detail, style) {
    const row = element('li', '');
    row.append(element('span', title), element('span', detail, style));
    return row;
}

async function loadRecommendations() {
    const request = ++recommendationRequest;
    recommendations = [];
    $('plan-button').disabled = true;
    $('recommendations').replaceChildren();
    $('lineup').replaceChildren();
    showMessage('plan-status', '');
    if (!session.username) {
        showMessage('recommendations-status', 'Sign in and save movies to see your matches.');
        return;
    }
    showMessage('recommendations-status', 'Finding matches…');
    try {
        const data = await api('recommendations');
        if (request !== recommendationRequest) return;
        recommendations = data.movies.filter((movie) => movie.score > 0);
        showMessage('recommendations-status', recommendations.length ? '' : 'Save a movie to find matches with shared genres.');
        $('recommendations').replaceChildren(...recommendations.slice(0, 5).map((movie) =>
            compactRow(movie.title, Math.round(movie.score) + '% match', 'score')));
        $('plan-button').disabled = recommendations.length === 0;
    } catch (error) {
        if (request === recommendationRequest) showMessage('recommendations-status', error.message);
    }
}

function refresh() {
    return Promise.all([loadCatalog(), loadRecommendations()]);
}

async function changeFavorite(movie, button) {
    if (!session.username) {
        openAuth();
        return;
    }
    pendingChanges++;
    $('account-button').disabled = true;
    button.disabled = true;
    showMessage('notice', '');
    try {
        await api('favorite', {}, { movieId: movie.id, favorite: !movie.favorite });
        showMessage('notice', movie.favorite ? 'Removed ' + movie.title + '.' : 'Saved ' + movie.title + '.');
        await refresh();
    } catch (error) {
        button.disabled = false;
        showMessage('notice', error.message);
    } finally {
        pendingChanges--;
        $('account-button').disabled = pendingChanges > 0;
    }
}

function setView(watchlist) {
    savedOnly = watchlist;
    page = 1;
    $('browse').setAttribute('aria-pressed', String(!watchlist));
    $('watchlist').setAttribute('aria-pressed', String(watchlist));
}

function setSession(data) {
    session = data;
    showMessage('username', data.username);
    $('account-button').textContent = data.username ? 'Sign out' : 'Sign in';
    showMessage('notice', '');
}

function setAuthMode(register) {
    registerMode = register;
    const label = register ? 'Create account' : 'Sign in';
    $('auth-title').textContent = label;
    $('auth-submit').textContent = label;
    $('auth-mode').textContent = register ? 'Back to sign in' : 'Create an account';
    authForm.elements.password.autocomplete = register ? 'new-password' : 'current-password';
    showMessage('auth-error', '');
}

function openAuth() {
    authForm.reset();
    setAuthMode(false);
    auth.showModal();
}

$('account-button').addEventListener('click', async () => {
    if (!session.username) {
        openAuth();
        return;
    }
    $('account-button').disabled = true;
    try {
        setSession(await api('logout', {}, {}));
        setView(false);
        await refresh();
    } catch (error) {
        showMessage('notice', error.message);
    } finally {
        $('account-button').disabled = false;
    }
});
$('close-auth').addEventListener('click', () => auth.close());
$('auth-mode').addEventListener('click', () => setAuthMode(!registerMode));
auth.addEventListener('cancel', (event) => {
    if ($('auth-submit').disabled) event.preventDefault();
});
authForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const controls = ['auth-submit', 'auth-mode', 'close-auth'].map($);
    controls.forEach((control) => { control.disabled = true; });
    showMessage('auth-error', '');
    try {
        const data = await api(registerMode ? 'register' : 'login', {}, Object.fromEntries(new FormData(authForm)));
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

$('browse').addEventListener('click', () => {
    setView(false);
    loadCatalog();
});
$('watchlist').addEventListener('click', () => {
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
$('previous').addEventListener('click', () => {
    if (page > 1) {
        page--;
        loadCatalog();
    }
});
$('next').addEventListener('click', () => {
    if (page < pages) {
        page++;
        loadCatalog();
    }
});

$('planner').addEventListener('submit', (event) => {
    event.preventDefault();
    const minutes = event.currentTarget.elements.minutes.valueAsNumber;
    const plan = planMarathon(recommendations, minutes);
    $('lineup').replaceChildren(...plan.movies.map((movie) =>
        compactRow(movie.title, movie.duration + ' min', 'muted')));
    if (!plan.movies.length) {
        showMessage('plan-status', 'None of your matches fit in that time.');
        return;
    }
    const hours = Math.floor(plan.total / 60);
    const runtime = hours ? hours + 'h ' + (plan.total % 60) + 'm' : plan.total + ' min';
    showMessage('plan-status', 'Total runtime · ' + runtime + ' · ' + (minutes - plan.total) + ' min free');
});

async function initialize() {
    $('account-button').disabled = true;
    try {
        setSession(await api('session'));
    } catch (error) {
        showMessage('notice', error.message);
    } finally {
        $('account-button').disabled = false;
    }

    await Promise.all([
        refresh(),
        api('genres').then(({ genres }) => {
            filters.elements.genre.append(...genres.map((genre) => new Option(genre, genre)));
        }).catch((error) => showMessage('notice', error.message)),
    ]);
}
initialize();
