<script lang="ts">
	/** Texto que se va escribiendo letra por letra; avisa al terminar. */
	let { texto, vel = 28, alTerminar }: { texto: string; vel?: number; alTerminar?: () => void } = $props();
	let n = $state(0);
	$effect(() => {
		const t = texto;
		n = 0;
		const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reducido) { n = t.length; alTerminar?.(); return; }
		const id = setInterval(() => {
			n++;
			if (n >= t.length) { clearInterval(id); alTerminar?.(); }
		}, vel);
		return () => clearInterval(id);
	});
</script>

<span>{texto.slice(0, n)}</span>{#if n < texto.length}<span class="cursor">|</span>{/if}

<style>
	.cursor { animation: c 0.8s steps(1) infinite; opacity: 0.6; }
	@keyframes c { 50% { opacity: 0; } }
</style>
