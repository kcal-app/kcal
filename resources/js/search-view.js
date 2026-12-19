export default function searchView() {
    return {
        results: [],
        size: 12,
        loadedPages: 0,
        morePages: false,
        searchTerm: '',
        filterTags: [],
        searching: false,
        error: '',
        typing: false,
        searchTimer: null,
        scrollTimer: null,
        request: null,
        restoring: false,
        restorePages: 1,
        restoreScroll: 0,

        init() {
            this.onPopState = () => this.restore();
            this.onScroll = () => {
                if (!this.restoring && !this.scrollTimer) {
                    this.scrollTimer = setTimeout(() => {
                        this.scrollTimer = null;
                        this.savePosition();
                    }, 150);
                }
            };
            this.onPageHide = () => this.savePosition();
            this.onPageShow = event => {
                if (event.persisted) {
                    window.scrollTo(0, history.state?.searchView?.scrollY || 0);
                }
            };
            window.addEventListener('popstate', this.onPopState);
            window.addEventListener('scroll', this.onScroll, { passive: true });
            window.addEventListener('pagehide', this.onPageHide);
            window.addEventListener('pageshow', this.onPageShow);
            history.scrollRestoration = 'manual';
            this.restore();
        },

        destroy() {
            clearTimeout(this.searchTimer);
            clearTimeout(this.scrollTimer);
            this.request?.abort();
            window.removeEventListener('popstate', this.onPopState);
            window.removeEventListener('scroll', this.onScroll);
            window.removeEventListener('pagehide', this.onPageHide);
            window.removeEventListener('pageshow', this.onPageShow);
        },

        savePosition() {
            if (this.restoring) {
                return;
            }
            history.replaceState({
                ...history.state,
                searchView: { pages: this.loadedPages, scrollY: window.scrollY },
            }, '');
        },

        updateUrl(method) {
            const url = new URL(window.location.href);
            url.searchParams.delete('search');
            url.searchParams.delete('tag[]');
            if (this.searchTerm) {
                url.searchParams.set('search', this.searchTerm);
            }
            this.filterTags.forEach(tag => url.searchParams.append('tag[]', tag));
            history[method]({
                ...history.state,
                searchView: { pages: 0, scrollY: 0 },
            }, '', url);
        },

        resetResults() {
            this.request?.abort();
            this.results = [];
            this.loadedPages = 0;
            this.morePages = false;
            this.searching = false;
            this.error = '';
            this.restoring = false;
        },

        search(event) {
            if (!this.typing) {
                this.savePosition();
            }
            this.searchTerm = event.target.value;
            this.resetResults();
            this.updateUrl(this.typing ? 'replaceState' : 'pushState');
            this.typing = true;
            clearTimeout(this.searchTimer);
            this.searchTimer = setTimeout(() => {
                this.typing = false;
                this.loadMore();
            }, 400);
        },

        updateFilters(tag) {
            clearTimeout(this.searchTimer);
            this.typing = false;
            this.savePosition();
            this.filterTags = this.filterTags.includes(tag)
                ? this.filterTags.filter(selected => selected !== tag)
                : [...this.filterTags, tag];
            this.resetResults();
            this.updateUrl('pushState');
            this.loadMore();
        },

        restore() {
            clearTimeout(this.searchTimer);
            clearTimeout(this.scrollTimer);
            this.scrollTimer = null;
            this.typing = false;
            this.resetResults();
            const url = new URL(window.location.href);
            this.searchTerm = url.searchParams.get('search') || '';
            this.filterTags = url.searchParams.getAll('tag[]');
            this.restorePages = Math.max(1, history.state?.searchView?.pages || 1);
            this.restoreScroll = history.state?.searchView?.scrollY || 0;
            this.restoring = true;
            this.loadMore();
        },

        async loadMore() {
            if (this.searching) {
                return;
            }
            const request = new AbortController();
            this.request = request;
            this.searching = true;
            this.error = '';
            try {
                do {
                    const url = new URL(this.$root.dataset.route, window.location.origin);
                    url.searchParams.set('page[number]', this.loadedPages + 1);
                    url.searchParams.set('page[size]', this.size);
                    if (this.searchTerm) {
                        url.searchParams.set('filter[search]', this.searchTerm);
                    }
                    this.filterTags.forEach(tag => url.searchParams.append('filter[tags.all][]', tag));
                    const response = await fetch(url, { signal: request.signal });
                    if (!response.ok) {
                        throw new Error(`Search request failed (${response.status})`);
                    }
                    const data = await response.json();
                    if (request.signal.aborted) {
                        return;
                    }
                    this.results = [...this.results, ...data.data.map(result => result.attributes)];
                    this.loadedPages++;
                    this.morePages = this.loadedPages < data.meta.page['last-page'];
                } while (this.restoring && this.morePages && this.loadedPages < this.restorePages);

                if (this.restoring) {
                    await this.$nextTick();
                    if (request.signal.aborted) {
                        return;
                    }
                    window.scrollTo(0, this.restoreScroll);
                    this.restoring = false;
                }
                this.savePosition();
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('Unable to load search results:', error);
                    this.error = 'Unable to load results. Please try again.';
                }
            } finally {
                if (this.request === request) {
                    this.request = null;
                    this.searching = false;
                }
            }
        },
    };
}
