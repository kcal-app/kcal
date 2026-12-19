import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';

export default defineConfig({
    plugins: [
        laravel({
            input: [
                'resources/css/app.css',
                'resources/css/recipes/edit.css',
                'resources/js/app.js',
                'resources/js/draggable.js',
                'resources/js/quill.js',
            ],
            refresh: true,
        }),
    ],
});
