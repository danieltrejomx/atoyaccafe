<script lang="ts">
	/** Cactus chef animado: entra, saluda con el brazo y parpadea. */
	let { tam = 120, saluda = true, apenado = false }: { tam?: number; saluda?: boolean; apenado?: boolean } = $props();
</script>

<svg class="cactus" class:saluda width={tam} height={tam * 1.25} viewBox="0 0 120 150" aria-hidden="true">
	<!-- Gorro de chef -->
	<g class="gorro">
		<rect x="40" y="22" width="40" height="14" rx="3" fill="#fff" stroke="#d9d4c7" stroke-width="2" />
		<circle cx="46" cy="18" r="11" fill="#fff" stroke="#d9d4c7" stroke-width="2" />
		<circle cx="60" cy="12" r="13" fill="#fff" stroke="#d9d4c7" stroke-width="2" />
		<circle cx="74" cy="18" r="11" fill="#fff" stroke="#d9d4c7" stroke-width="2" />
		<rect x="41" y="20" width="38" height="10" fill="#fff" />
	</g>
	<!-- Brazo izquierdo (fijo) -->
	<path d="M38 82 C 24 82, 20 74, 20 62 C 20 56, 28 56, 28 62 C 28 70, 32 72, 38 72 Z" fill="#5f8a4a" />
	<!-- Brazo derecho (saluda) -->
	<g class="brazo">
		<path d="M82 80 C 96 80, 100 70, 100 56 C 100 49, 92 49, 92 56 C 92 66, 88 70, 82 70 Z" fill="#5f8a4a" />
	</g>
	<!-- Cuerpo -->
	<rect x="36" y="34" width="48" height="96" rx="24" fill="#6f9a58" />
	<path d="M50 44 V120 M60 40 V124 M70 44 V120" stroke="#5f8a4a" stroke-width="2" stroke-linecap="round" opacity=".6" />
	<!-- Cara -->
	<g class="ojos">
		<ellipse cx="51" cy="62" rx="4" ry="5" fill="#25331f" />
		<ellipse cx="69" cy="62" rx="4" ry="5" fill="#25331f" />
		<circle cx="52.5" cy="60.5" r="1.4" fill="#fff" />
		<circle cx="70.5" cy="60.5" r="1.4" fill="#fff" />
	</g>
	<circle cx="45" cy="72" r={apenado ? 6 : 4} fill="#f2a7a0" opacity={apenado ? 0.95 : 0.7} />
	<circle cx="75" cy="72" r={apenado ? 6 : 4} fill="#f2a7a0" opacity={apenado ? 0.95 : 0.7} />
	{#if apenado}
		<!-- Sonrisa nerviosa y gotita -->
		<path d="M50 77 Q54 73 57 77 Q60 81 63 77 Q66 73 70 77" stroke="#25331f" stroke-width="2.6" fill="none" stroke-linecap="round" />
		<path d="M45 56 L55 52 M75 56 L65 52" stroke="#25331f" stroke-width="2.2" stroke-linecap="round" />
		<path class="gota" d="M86 46 C 86 46, 80 55, 80 59 A 6 6 0 0 0 92 59 C 92 55, 86 46, 86 46 Z" fill="#8fd0ef" stroke="#5aa9d0" stroke-width="1.2" />
	{:else}
		<path d="M52 74 Q60 82 68 74" stroke="#25331f" stroke-width="3" fill="none" stroke-linecap="round" />
	{/if}
	<!-- Mandil -->
	<path d="M42 92 H78 V118 C78 124, 42 124, 42 118 Z" fill="#fff" opacity=".95" />
	<path d="M48 92 L44 84 M72 92 L76 84" stroke="#fff" stroke-width="3" stroke-linecap="round" />
	<!-- Maceta -->
	<path d="M30 126 H90 L84 148 H36 Z" fill="#c9774a" />
	<rect x="27" y="122" width="66" height="9" rx="3" fill="#b5653b" />
</svg>

<style>
	.cactus { display: block; overflow: visible; }
	.brazo { transform-origin: 84px 76px; }
	.saluda .brazo { animation: saludo 1.2s ease-in-out 0.4s 3; }
	@keyframes saludo { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-22deg); } 75% { transform: rotate(14deg); } }
	.ojos { transform-origin: 60px 62px; animation: parpadeo 4s infinite; }
	@keyframes parpadeo { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }
	.gorro { transform-origin: 60px 30px; animation: gorro 3s ease-in-out infinite; }
	@keyframes gorro { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-4deg); } }
	.gota { animation: gota 1.8s ease-in infinite; }
	@keyframes gota { 0% { transform: translateY(-4px); opacity: 0; } 20% { opacity: 1; } 80% { transform: translateY(14px); opacity: 1; } 100% { transform: translateY(18px); opacity: 0; } }
	@media (prefers-reduced-motion: reduce) { .brazo, .ojos, .gorro, .gota { animation: none !important; } }
</style>
