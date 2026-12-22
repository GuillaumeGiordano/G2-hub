<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { theme } from '@g2-hub/ui/theme.svelte.js';
	import { Toaster } from '@g2-hub/ui/components/ui/toaster/index.js';
	import type { LayoutData } from './$types';
	import '../app.css';

	let { children, data }: { children: Snippet; data: LayoutData } = $props();

	onMount(() => theme.init());
</script>

<svelte:head>
	<title>{data.hubName}</title>
</svelte:head>

{@render children()}

<Toaster />
