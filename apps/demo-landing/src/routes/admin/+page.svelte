<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { Alert } from '@g2-hub/ui/components/ui/alert/index.js';
	import { Badge } from '@g2-hub/ui/components/ui/badge/index.js';
	import { Button } from '@g2-hub/ui/components/ui/button/index.js';
	import { Card } from '@g2-hub/ui/components/ui/card/index.js';
	import { EmptyState } from '@g2-hub/ui/components/ui/empty-state/index.js';
	import { FileInput } from '@g2-hub/ui/components/ui/file-input/index.js';
	import { Input } from '@g2-hub/ui/components/ui/input/index.js';
	import { Progress } from '@g2-hub/ui/components/ui/progress/index.js';
	import { Select } from '@g2-hub/ui/components/ui/select/index.js';
	import { Table } from '@g2-hub/ui/components/ui/table/index.js';
	import { Textarea } from '@g2-hub/ui/components/ui/textarea/index.js';
	import { ImagePlus, Plus, Trash2 } from '@lucide/svelte';
	import MediaPicker, { type PickedMedia } from '$lib/components/MediaPicker.svelte';
	import type { CreationRow } from './+page.server';
	import type { ActionData, PageData } from './$types';

	// The demo site's own admin — what a client's back-office does to feed its gallery (§22):
	// 1. the site's server gets an upload ticket from G2 Hub (secret key, never in this page);
	// 2. this page PUTs the photo straight to storage with the signed URL (progress bar);
	// 3. the site's server confirms it and saves title + price + G2 Hub file id in ITS database.
	// Or the photo is CHOSEN in the hub's media library (§23): the site stores its id and pins it.
	let { data, form }: { data: PageData; form: ActionData } = $props();

	let picked = $state<PickedMedia | null>(null);
	let pickBusy = $state(false);

	let file = $state<File | null>(null);
	let title = $state('');
	let price = $state('');
	let alt = $state('');
	let caption = $state('');
	// '' = the site's gallery (the usual case); sometimes another folder of the application.
	let folder = $state('');
	const folderOptions = $derived([
		{ value: '', label: `${data.galleryPath} (galerie du site)` },
		...data.folders
			.filter((f) => f.path.toLowerCase() !== data.galleryPath.toLowerCase())
			.map((f) => ({ value: f.id, label: f.visibility === 'PRIVATE' ? `${f.path} (privé)` : f.path }))
	]);
	let progress = $state(0);
	let busy = $state(false);
	let message = $state<{ kind: 'success' | 'error'; text: string } | null>(null);
	// The library FileInput keeps its own selection: re-mount it to clear it after an upload.
	let round = $state(0);

	const priceFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

	/** The FileInput exposes no callback: its native `change` bubbles up to this wrapper. */
	function onpick(e: Event) {
		const input = e.target as HTMLInputElement;
		if (input.type === 'file') file = input.files?.[0] ?? null;
	}

	function put(url: string, body: File, contentType: string) {
		return new Promise<void>((resolve, reject) => {
			const xhr = new XMLHttpRequest();
			xhr.open('PUT', url);
			xhr.setRequestHeader('Content-Type', contentType);
			xhr.upload.onprogress = (e) => e.lengthComputable && (progress = Math.round((e.loaded / e.total) * 100));
			xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Stockage : ${xhr.status}`)));
			xhr.onerror = () => reject(new Error('Envoi interrompu.'));
			xhr.send(body);
		});
	}

	async function errorOf(res: Response) {
		const body = await res.json().catch(() => null);
		return (body as { message?: string } | null)?.message ?? 'Envoi impossible.';
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		message = null;
		if (!file || !title.trim()) {
			message = { kind: 'error', text: 'Choisissez une photo et donnez-lui un titre.' };
			return;
		}
		busy = true;
		progress = 0;
		try {
			const t = await fetch('/admin/upload', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type, alt, caption, folder })
			});
			if (!t.ok) throw new Error(await errorOf(t));
			const ticket = (await t.json()) as { fileId: string; uploadUrl: string; contentType: string };
			await put(ticket.uploadUrl, file, ticket.contentType);
			const done = await fetch(`/admin/upload/${ticket.fileId}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ title, price })
			});
			if (!done.ok) throw new Error(await errorOf(done));
			const where = folderOptions.find((o) => o.value === folder)?.label;
			message = {
				kind: 'success',
				text: folder
					? `« ${title} » ajoutée dans « ${where} » (G2 Hub) : hors de la galerie, elle n'est pas sur la page d'accueil.`
					: `« ${title} » ajoutée : elle est sur le site et dans la médiathèque G2 Hub.`
			};
			file = null;
			title = price = alt = caption = '';
			round++;
			await invalidateAll();
		} catch (err) {
			message = { kind: 'error', text: (err as Error).message };
		} finally {
			busy = false;
		}
	}
</script>

{#snippet photoCell(row: CreationRow)}
	{#if row.photo?.thumbnailUrl}
		<img class="thumb" src={row.photo.thumbnailUrl} alt={row.photo.alt ?? row.title} />
	{:else}
		<span class="muted">—</span>
	{/if}
{/snippet}

{#snippet titleCell(row: CreationRow)}
	<div class="strong">{row.title}</div>
	{#if row.photo?.caption}<div class="muted small">{row.photo.caption}</div>{/if}
{/snippet}

{#snippet priceCell(row: CreationRow)}
	{row.priceCents === null ? '—' : priceFormat.format(row.priceCents / 100)}
{/snippet}

{#snippet statusCell(row: CreationRow)}
	{#if !row.photo}
		<Badge label="Photo introuvable" variant="danger" />
	{:else if row.photo.status === 'READY'}
		<Badge label="En ligne" variant="success" />
	{:else}
		<Badge label="Traitement…" variant="info" />
	{/if}
{/snippet}

{#snippet actionsCell(row: CreationRow)}
	<form method="POST" action="?/delete" use:enhance class="right">
		<input type="hidden" name="id" value={row.id} />
		<Button type="submit" variant="ghost" size="sm" icon={Trash2}>Supprimer</Button>
	</form>
{/snippet}

<div class="admin">
	<h1>Admin du site — Boulangerie Côté Sud</h1>
	<p class="muted">
		Démonstration du back-office d'un site client : les photos partent dans G2 Hub, les infos métier
		(titre, prix) restent dans la base du site. <a href="/">Voir le site</a>
	</p>

	{#if !data.configured}
		<Alert variant="warning" title="Admin non configuré">Renseignez DEMO_HUB_SECRET_KEY dans le .env.</Alert>
	{/if}

	<Card>
		{#snippet header()}
			<div class="card-title">Ajouter une photo</div>
		{/snippet}
		<form class="form" onsubmit={submit}>
			<div class="picker" onchange={onpick} role="presentation">
				{#key round}
					<FileInput label="Photo" accept="image/jpeg,image/png,image/webp" hint="JPEG, PNG ou WebP — 20 Mo max." />
				{/key}
			</div>
			<div class="row">
				<Input label="Titre" bind:value={title} required placeholder="Croissant pur beurre" />
				<Input label="Prix (€)" bind:value={price} placeholder="1,40" />
			</div>
			{#if folderOptions.length > 1}
				<Select
					label="Dossier"
					bind:value={folder}
					options={folderOptions}
					placeholder=""
					hint="La page d'accueil n'affiche que la galerie : une photo rangée ailleurs n'y apparaît pas."
				/>
			{/if}
			<Input label="Texte alternatif" bind:value={alt} placeholder="Croissant doré sur une planche en bois" />
			<Textarea label="Légende" bind:value={caption} rows={2} placeholder="Feuilleté au beurre AOP, cuit chaque matin." />
			{#if busy}<Progress value={progress} showValue label="Envoi de la photo" />{/if}
			{#if message}<Alert variant={message.kind}>{message.text}</Alert>{/if}
			<div class="form-submit">
				<Button type="submit" icon={ImagePlus} loading={busy} disabled={!data.configured}>Ajouter</Button>
			</div>
		</form>
	</Card>

	<Card>
		{#snippet header()}
			<div class="card-title">Utiliser une photo de la médiathèque</div>
		{/snippet}
		<form
			class="form"
			method="POST"
			action="?/pick"
			use:enhance={() => {
				pickBusy = true;
				return async ({ result, update }) => {
					pickBusy = false;
					if (result.type === 'success') picked = null;
					await update();
				};
			}}
		>
			<div class="chosen">
				{#if picked?.thumbnailUrl}
					<img class="thumb" src={picked.thumbnailUrl} alt={picked.alt ?? picked.name} />
					<span class="muted">{picked.name}</span>
				{:else}
					<span class="muted">Aucune photo choisie.</span>
				{/if}
				<MediaPicker endpoint="/admin/media" foldersEndpoint="/admin/folders" onselect={(m) => (picked = m)} />
			</div>
			<input type="hidden" name="fileId" value={picked?.id ?? ''} />
			<div class="row">
				<Input label="Titre" name="title" required placeholder="Pain de campagne" />
				<Input label="Prix (€)" name="price" placeholder="3,20" />
			</div>
			<p class="muted small">
				La photo reste dans la médiathèque : le site l'épingle, G2 Hub en bloque la suppression tant
				que cette création l'utilise.
			</p>
			{#if form?.message}<Alert variant="error">{form.message}</Alert>{/if}
			{#if form?.picked}<Alert variant="success">« {form.picked} » ajoutée avec une photo de la médiathèque.</Alert>{/if}
			<div class="form-submit">
				<Button type="submit" icon={Plus} loading={pickBusy} disabled={!data.configured || !picked}>Ajouter</Button>
			</div>
		</form>
	</Card>

	<h2>Créations du site ({data.rows.length})</h2>
	{#if data.rows.length === 0}
		<EmptyState icon={ImagePlus} title="Aucune création" description="Ajoutez une première photo ci-dessus." />
	{:else}
		<Table
			rows={data.rows}
			columns={[
				{ key: 'photo', label: '', width: '72px', cell: photoCell },
				{ key: 'title', label: 'Création', cell: titleCell },
				{ key: 'priceCents', label: 'Prix', align: 'right', cell: priceCell },
				{ key: 'createdAt', label: 'Photo', cell: statusCell },
				{ key: 'id', label: '', align: 'right', cell: actionsCell }
			]}
		/>
	{/if}
</div>

<style>
	.admin {
		max-width: 900px;
		margin: 0 auto;
		padding: 32px 16px 64px;
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	h1 {
		font-size: 24px;
		font-weight: 700;
		color: var(--text-heading);
		margin: 0;
	}
	h2 {
		font-size: 18px;
		font-weight: 600;
		color: var(--text-heading);
		margin: 8px 0 0;
	}
	.muted {
		color: var(--text-muted);
		margin: 0;
	}
	.muted a {
		color: var(--primary);
	}
	.small {
		font-size: 12px;
	}
	.strong {
		font-weight: 600;
		color: var(--text-heading);
	}
	.card-title {
		font-size: 14px;
		font-weight: 600;
		color: var(--text-heading);
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.row {
		display: grid;
		grid-template-columns: 2fr 1fr;
		gap: 14px;
	}
	.form-submit,
	.right {
		display: flex;
		justify-content: flex-end;
	}
	.chosen {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.thumb {
		width: 56px;
		height: 56px;
		border-radius: var(--radius-md);
		object-fit: cover;
		display: block;
	}
	@media (max-width: 640px) {
		.row {
			grid-template-columns: 1fr;
		}
	}
</style>
