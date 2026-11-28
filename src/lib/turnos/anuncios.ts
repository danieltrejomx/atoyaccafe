// Campana (WebAudio, sin archivos) y voz es-MX. La cola evita que dos anuncios se pisen.
let ctx: AudioContext | undefined;

export function desbloquearAudio() {
	try {
		ctx ??= new AudioContext();
		void ctx.resume();
		speechSynthesis?.getVoices();
	} catch {
		/* sin audio disponible */
	}
}

export function campana() {
	if (!ctx) return;
	const t = ctx.currentTime;
	for (const [f, d] of [[880, 0], [1318, 0.18]] as const) {
		const o = ctx.createOscillator();
		const g = ctx.createGain();
		o.type = 'sine';
		o.frequency.value = f;
		g.gain.setValueAtTime(0.0001, t + d);
		g.gain.exponentialRampToValueAtTime(0.5, t + d + 0.02);
		g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.2);
		o.connect(g).connect(ctx.destination);
		o.start(t + d);
		o.stop(t + d + 1.3);
	}
}

/** Elige la voz más natural en español mexicano disponible (preferencia mujer). */
function mejorVoz(): SpeechSynthesisVoice | undefined {
	const voces = speechSynthesis.getVoices();
	const es = voces.filter((v) => v.lang.replace('_', '-').startsWith('es'));
	// Prioridad: voces femeninas naturales de Google/Microsoft, luego cualquier es-MX
	const prioridad = [
		// Google español MX (voz femenina por defecto)
		(v: SpeechSynthesisVoice) => /google.*español/i.test(v.name) && v.lang.replace('_', '-') === 'es-MX',
		(v: SpeechSynthesisVoice) => /google.*español/i.test(v.name),
		// Microsoft voces femeninas mexicanas
		(v: SpeechSynthesisVoice) => /dalia|sabina|larissa|nuria/i.test(v.name) && v.lang.replace('_', '-') === 'es-MX',
		(v: SpeechSynthesisVoice) => /dalia|sabina|larissa|nuria|elvira|abril/i.test(v.name),
		// macOS voces femeninas
		(v: SpeechSynthesisVoice) => /paulina|angelica|mónica/i.test(v.name),
		// Cualquier es-MX
		(v: SpeechSynthesisVoice) => v.lang.replace('_', '-') === 'es-MX',
		(v: SpeechSynthesisVoice) => v.lang.replace('_', '-').startsWith('es'),
	];
	for (const filtro of prioridad) {
		const encontrada = es.find(filtro);
		if (encontrada) return encontrada;
	}
	return es[0];
}

export function hablar(texto: string) {
	if (typeof speechSynthesis === 'undefined') return;
	speechSynthesis.cancel();
	const u = new SpeechSynthesisUtterance(texto);
	u.lang = 'es-MX';
	u.rate = 0.95;
	u.pitch = 1.05;
	u.volume = 1;
	const voz = mejorVoz();
	if (voz) u.voice = voz;
	speechSynthesis.speak(u);
}

/** Ejecuta `correr(item)` de uno en uno, dejando `espera` ms entre el inicio de cada uno. */
export function crearCola<T>(correr: (item: T) => void, espera: number) {
	const pendientes: T[] = [];
	let ocupado = false;
	function siguiente() {
		const item = pendientes.shift();
		if (item === undefined) {
			ocupado = false;
			return;
		}
		correr(item);
		setTimeout(siguiente, espera);
	}
	return {
		agregar(item: T) {
			pendientes.push(item);
			if (!ocupado) {
				ocupado = true;
				siguiente();
			}
		}
	};
}
