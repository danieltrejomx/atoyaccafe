<script lang="ts">
	import { onMount } from 'svelte';
	import { crearStream } from '$lib/stream.svelte';

	let { rol }: { rol: 'admin' | 'caja' | 'cocina' } = $props();

	const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

	let estado = $state<'idle' | 'conectando' | 'activo' | 'error'>('idle');
	let hablando = $state(false);
	let errorMsg = $state('');
	let pc: RTCPeerConnection | null = null;
	let localStream: MediaStream | null = null;
	let remoteAudio: HTMLAudioElement;
	let volumen = $state(0);

	const esAdmin = rol === 'admin';

	async function enviarSignal(tipo: string, data: any) {
		await fetch('/api/intercom', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ tipo, data })
		});
	}

	function crearPC() {
		pc?.close();
		pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
		pc.onicecandidate = (e) => {
			if (e.candidate) enviarSignal('ice', e.candidate.toJSON());
		};
		pc.ontrack = (e) => {
			remoteAudio.srcObject = e.streams[0];
			remoteAudio.play().catch(() => {});
		};
		pc.onconnectionstatechange = () => {
			if (pc?.connectionState === 'connected') estado = 'activo';
			if (pc?.connectionState === 'failed') { estado = 'error'; errorMsg = 'Conexión perdida'; }
			if (pc?.connectionState === 'disconnected') colgar();
		};
		return pc;
	}

	async function obtenerMic() {
		try {
			localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
			return localStream;
		} catch {
			estado = 'error';
			errorMsg = 'No se pudo acceder al micrófono';
			return null;
		}
	}

	// Admin inicia la llamada
	async function llamar() {
		estado = 'conectando';
		errorMsg = '';
		const stream = await obtenerMic();
		if (!stream) return;
		const conn = crearPC();
		// Admin: mic siempre activo para que pueda hablar cuando quiera
		for (const track of stream.getTracks()) conn.addTrack(track, stream);
		// Si es admin, iniciar con mic muteado (push-to-talk)
		if (esAdmin) {
			for (const track of stream.getAudioTracks()) track.enabled = false;
		}
		const offer = await conn.createOffer();
		await conn.setLocalDescription(offer);
		await enviarSignal('offer', offer);
	}

	// Caja/cocina: responder automáticamente
	async function responder(offer: RTCSessionDescriptionInit) {
		estado = 'conectando';
		const stream = await obtenerMic();
		if (!stream) return;
		const conn = crearPC();
		// Caja: mic siempre activo para que admin escuche el ambiente
		for (const track of stream.getTracks()) conn.addTrack(track, stream);
		await conn.setRemoteDescription(new RTCSessionDescription(offer));
		const answer = await conn.createAnswer();
		await conn.setLocalDescription(answer);
		await enviarSignal('answer', answer);
	}

	function colgar() {
		enviarSignal('colgar', {}).catch(() => {});
		limpiar();
	}

	function limpiar() {
		pc?.close();
		pc = null;
		localStream?.getTracks().forEach((t) => t.stop());
		localStream = null;
		estado = 'idle';
		hablando = false;
	}

	// Push-to-talk para admin
	function empezarHablar() {
		if (!esAdmin || !localStream) return;
		for (const track of localStream.getAudioTracks()) track.enabled = true;
		hablando = true;
	}
	function dejarHablar() {
		if (!esAdmin || !localStream) return;
		for (const track of localStream.getAudioTracks()) track.enabled = false;
		hablando = false;
	}

	// Medir volumen del audio remoto para indicador visual
	function medirVolumen() {
		if (!remoteAudio?.srcObject) { volumen = 0; return; }
		try {
			const ctx = new AudioContext();
			const source = ctx.createMediaStreamSource(remoteAudio.srcObject as MediaStream);
			const analyser = ctx.createAnalyser();
			analyser.fftSize = 256;
			source.connect(analyser);
			const data = new Uint8Array(analyser.frequencyBinCount);
			const check = () => {
				if (estado !== 'activo') { ctx.close(); volumen = 0; return; }
				analyser.getByteFrequencyData(data);
				const avg = data.reduce((a, b) => a + b, 0) / data.length;
				volumen = Math.min(100, Math.round(avg * 1.5));
				requestAnimationFrame(check);
			};
			check();
		} catch {}
	}

	// SSE: escuchar señales
	const stream = crearStream({
		'intercom.signal': (d) => {
			const deAdmin = d.de.startsWith('admin:');
			// Ignorar mis propias señales
			if (esAdmin && deAdmin) return;
			if (!esAdmin && !deAdmin) return;

			if (d.tipo === 'offer' && !esAdmin) {
				responder(d.data);
			} else if (d.tipo === 'answer' && esAdmin && pc) {
				pc.setRemoteDescription(new RTCSessionDescription(d.data));
			} else if (d.tipo === 'ice' && pc) {
				pc.addIceCandidate(new RTCIceCandidate(d.data)).catch(() => {});
			} else if (d.tipo === 'colgar') {
				limpiar();
			}
		}
	});

	$effect(() => {
		if (estado === 'activo') medirVolumen();
	});

	onMount(() => {
		stream.abrir();
		return () => { stream.cerrar(); limpiar(); };
	});
</script>

<audio bind:this={remoteAudio} autoplay playsinline></audio>

<div class="intercom" class:activo={estado === 'activo'} class:hablando>
	{#if estado === 'idle'}
		{#if esAdmin}
			<button class="ic-btn" onclick={llamar} title="Conectar intercom con el café">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
					<path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
					<line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
				</svg>
			</button>
		{:else}
			<span class="ic-standby" title="Intercom listo">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
					<path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
				</svg>
			</span>
		{/if}
	{:else if estado === 'conectando'}
		<span class="ic-conectando" title="Conectando...">
			<svg class="spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
				<path d="M12 2a10 10 0 0 1 10 10"/>
			</svg>
		</span>
	{:else if estado === 'activo'}
		{#if esAdmin}
			<button
				class="ic-btn ic-hablar"
				class:ic-on={hablando}
				onpointerdown={empezarHablar}
				onpointerup={dejarHablar}
				onpointerleave={dejarHablar}
				title="Mantén presionado para hablar"
			>
				<svg width="20" height="20" viewBox="0 0 24 24" fill={hablando ? '#fff' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
					<path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
					<line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
				</svg>
			</button>
			{#if volumen > 5}
				<span class="ic-vol" style:width="{Math.min(volumen, 60)}px"></span>
			{/if}
		{:else}
			<span class="ic-live" title="Admin escuchando">EN VIVO</span>
			{#if volumen > 5}
				<span class="ic-vol" style:width="{Math.min(volumen, 60)}px"></span>
			{/if}
		{/if}
		<button class="ic-colgar" onclick={colgar} title="Desconectar">✕</button>
	{:else if estado === 'error'}
		<span class="ic-error" title={errorMsg}>⚠</span>
		<button class="ic-btn" onclick={llamar}>Reintentar</button>
	{/if}
</div>

<style>
	.intercom {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}
	.ic-btn {
		border: 0;
		background: rgba(255,255,255,0.15);
		color: var(--c-menta-tv, #a8d5ba);
		border-radius: 50%;
		width: 36px;
		height: 36px;
		display: grid;
		place-items: center;
		cursor: pointer;
		transition: background 0.15s;
	}
	.ic-btn:hover { background: rgba(255,255,255,0.25); }
	.ic-hablar {
		background: rgba(76, 175, 80, 0.3);
		transition: background 0.1s, transform 0.1s;
	}
	.ic-hablar:active, .ic-on {
		background: #4caf50 !important;
		color: #fff;
		transform: scale(1.1);
	}
	.ic-standby {
		color: rgba(255,255,255,0.3);
		display: grid;
		place-items: center;
	}
	.ic-conectando { color: var(--c-maiz, #ffd54f); display: grid; place-items: center; }
	.spin { animation: ic-spin 0.8s linear infinite; }
	@keyframes ic-spin { to { transform: rotate(360deg); } }
	.ic-live {
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.08em;
		color: #fff;
		background: #e53935;
		padding: 2px 8px;
		border-radius: 10px;
		animation: ic-pulse 1.5s ease-in-out infinite;
	}
	@keyframes ic-pulse { 50% { opacity: 0.6; } }
	.ic-vol {
		height: 4px;
		background: #4caf50;
		border-radius: 2px;
		transition: width 0.1s;
		flex-shrink: 0;
	}
	.ic-colgar {
		border: 0;
		background: #e53935;
		color: #fff;
		border-radius: 50%;
		width: 24px;
		height: 24px;
		font-size: 12px;
		font-weight: 700;
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	.ic-colgar:hover { background: #c62828; }
	.ic-error { color: #ff9800; font-size: 18px; }
</style>
