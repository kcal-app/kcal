<div x-data="searchView" data-route="{{ $route }}">
    <div class="flex flex-col space-y-4 md:flex-row md:space-x-4 md:space-y-0">
        <nav class="md:w-1/4">
            <x-inputs.input name="search"
                            type="text"
                            class="w-full mb-4"
                            autocomplete="off"
                            autocapitalize="none"
                            inputmode="search"
                            placeholder="Search..."
                            x-model="searchTerm"
                            @input="search($event)" />
            <details open>
                <summary>Filters</summary>
                <div class="my-2 pl-2 p-1 border-blue-200 border-b-2 font-bold">Tags</div>
                <div class="flex flex-wrap">
                    @foreach($tags as $tag)
                        <button type="button"
                                class="m-1 rounded-full px-2 leading-loose cursor-pointer"
                                :class="filterTags.includes($el.dataset.tag) ? 'bg-gray-600 text-white' : 'bg-gray-200 hover:bg-gray-300'"
                                :aria-pressed="filterTags.includes($el.dataset.tag)"
                                data-tag="{{ $tag->name }}"
                                @click="updateFilters($el.dataset.tag)">{{ $tag->name }}</button>
                    @endforeach
                </div>
            </details>
        </nav>
        <section class="md:w-3/4">
            <div class="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-start">
                {{ $results }}
            </div>
            <svg x-show="searching || typing" class="animate-spin h-24 w-24 mx-auto my-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-5" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-25" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <div x-show="!searching && !typing && !error && results.length === 0"
                 class="h-full w-full font-extrabold text-red-100">
                <div class="text-center text-6xl md:text-9xl">Nothing Found</div>
                <svg class="h-24 w-24 m-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            </div>
            <div x-show="error" x-cloak role="alert" class="mt-4 text-red-700">
                <span x-text="error"></span>
                <button type="button" class="underline" @click="loadMore">Retry</button>
            </div>
            <x-inputs.button
                type="button"
                class="text-xl mt-4"
                class="bg-blue-800 hover:bg-blue-700 active:bg-blue-900 focus:border-blue-900 ring-blue-300"
                x-show="morePages && !searching && !error"
                x-cloak
                @click.prevent="loadMore">
                Load more
            </x-inputs.button>
        </section>
    </div>
</div>
