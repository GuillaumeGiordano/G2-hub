import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	// @g2-hub/db and @g2-hub/ui ship TypeScript / Svelte source — Vite must transpile them.
	ssr: { noExternal: ['@g2-hub/db', '@g2-hub/ui'] }
});
