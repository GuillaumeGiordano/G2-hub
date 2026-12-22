import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	// @g2-hub/ui ships Svelte / TypeScript source — Vite must transpile it.
	ssr: { noExternal: ['@g2-hub/ui'] }
});
