import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import searchView from '../resources/js/search-view.js';

let component;
let originalFetch;
let originalWindow;
let originalHistory;

function setup(initialUrl = 'http://example.test/foods') {
    originalFetch = globalThis.fetch;
    originalWindow = globalThis.window;
    originalHistory = globalThis.history;

    const listeners = new Map();
    const entries = [{ url: initialUrl, state: null }];
    let current = 0;
    const window = {
        location: new URL(initialUrl),
        scrollY: 0,
        addEventListener(name, listener) {
            listeners.set(name, listener);
        },
        removeEventListener(name) {
            listeners.delete(name);
        },
        scrollTo(x, y) {
            this.scrollY = y;
        },
        dispatch(name, event = {}) {
            listeners.get(name)?.(event);
        },
    };
    const history = {
        get state() {
            return entries[current].state;
        },
        replaceState(state, unused, url) {
            entries[current] = { state, url: new URL(url || window.location.href, window.location.href).href };
            window.location = new URL(entries[current].url);
        },
        pushState(state, unused, url) {
            entries.splice(current + 1);
            entries.push({ state, url: new URL(url, window.location.href).href });
            current++;
            window.location = new URL(entries[current].url);
        },
        go(offset) {
            current += offset;
            window.location = new URL(entries[current].url);
            listeners.get('popstate')?.({ state: this.state });
        },
    };
    globalThis.window = window;
    globalThis.history = history;
    component = searchView();
    component.$el = { dataset: { route: '/api/foods' } };
    component.$root = component.$el;
    component.$nextTick = () => Promise.resolve();
    return { history, window, entries };
}

function response(page, lastPage = 3) {
    return {
        ok: true,
        json: async () => ({
            data: [{ attributes: { name: `page ${page}` } }],
            meta: { page: { 'last-page': lastPage } },
        }),
    };
}

async function settled() {
    while (component.searching) {
        await new Promise(resolve => setImmediate(resolve));
    }
}

afterEach(() => {
    component?.destroy();
    globalThis.fetch = originalFetch;
    globalThis.window = originalWindow;
    globalThis.history = originalHistory;
});

test('search and tag changes create navigable, encoded states and restore loaded pages', async () => {
    const { history, window, entries } = setup();
    const requests = [];
    globalThis.fetch = async url => {
        requests.push(new URL(url));
        return response(Number(url.searchParams.get('page[number]')));
    };
    component.init();
    await settled();

    component.search({ target: { value: 'tea & milk' } });
    await new Promise(resolve => setTimeout(resolve, 450));
    await settled();
    assert.equal(requests.at(-1).searchParams.get('filter[search]'), 'tea & milk');
    component.updateFilters('sweet & sour');
    await settled();
    assert.equal(requests.at(-1).searchParams.get('filter[tags.all][]'), 'sweet & sour');
    await component.loadMore();
    window.scrollY = 480;
    window.dispatch('pagehide');
    assert.equal(entries.length, 3);

    history.go(-1);
    await settled();
    assert.equal(component.searchTerm, 'tea & milk');
    assert.deepEqual(component.filterTags, []);
    history.go(1);
    await settled();
    assert.deepEqual(component.filterTags, ['sweet & sour']);
    assert.equal(component.results.length, 2);
    assert.equal(window.scrollY, 480);
});

test('a typing burst creates one history step and Back cancels a pending search', async () => {
    const { history, entries } = setup();
    const requests = [];
    globalThis.fetch = async url => {
        requests.push(url.href);
        return response(1, 1);
    };
    component.init();
    await settled();
    component.search({ target: { value: 'r' } });
    component.search({ target: { value: 'rice' } });
    assert.equal(entries.length, 2);

    history.go(-1);
    await settled();
    await new Promise(resolve => setTimeout(resolve, 450));
    assert.equal(component.searchTerm, '');
    assert.equal(requests.length, 2);
    history.go(1);
    await settled();
    assert.equal(component.searchTerm, 'rice');
});

test('direct links restore filters and a failed page can be retried', async () => {
    setup('http://example.test/recipes?search=rice%20%26%20beans&tag%5B%5D=dinner');
    let attempts = 0;
    globalThis.fetch = async url => {
        attempts++;
        if (attempts === 1) {
            return { ok: false, status: 503 };
        }
        assert.equal(url.searchParams.get('filter[search]'), 'rice & beans');
        assert.equal(url.searchParams.get('filter[tags.all][]'), 'dinner');
        return response(1, 1);
    };
    const originalConsoleError = console.error;
    console.error = () => {};
    try {
        component.init();
        await settled();
        assert.match(component.error, /Unable to load/);
        await component.loadMore();
        assert.equal(component.error, '');
        assert.equal(component.results.length, 1);
    } finally {
        console.error = originalConsoleError;
    }
});

test('late responses cannot overwrite a newer filter', async () => {
    setup();
    let finishOld;
    globalThis.fetch = url => {
        if (!url.searchParams.has('filter[tags.all][]')) {
            return new Promise(resolve => { finishOld = resolve; });
        }
        return Promise.resolve(response(2, 1));
    };
    component.init();
    component.updateFilters('new');
    await settled();
    finishOld(response(1, 1));
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(component.results, [{ name: 'page 2' }]);
});

for (const resource of ['foods', 'recipes']) {
    test(`${resource} searches and pagination use the root API route from child controls`, async () => {
        setup(`http://example.test/${resource}`);
        component.$root.dataset.route = `/api/${resource}`;
        const requests = [];
        globalThis.fetch = async url => {
            requests.push(new URL(url));
            return response(Number(url.searchParams.get('page[number]')));
        };
        component.init();
        await settled();

        component.$el = { dataset: {} };
        component.search({ target: { value: 'plate' } });
        await new Promise(resolve => setTimeout(resolve, 450));
        await settled();
        assert.equal(requests.at(-1).pathname, `/api/${resource}`);
        assert.equal(component.error, '');
        assert.equal(component.results.length, 1);

        component.$el = { dataset: { tag: 'dinner' } };
        component.updateFilters('dinner');
        await settled();
        assert.equal(requests.at(-1).pathname, `/api/${resource}`);
        assert.equal(requests.at(-1).searchParams.get('filter[tags.all][]'), 'dinner');
        assert.equal(component.error, '');

        component.$el = { dataset: {} };
        await component.loadMore();
        assert.equal(requests.at(-1).pathname, `/api/${resource}`);
        assert.equal(requests.at(-1).searchParams.get('page[number]'), '2');
        assert.equal(component.results.length, 2);
    });
}
