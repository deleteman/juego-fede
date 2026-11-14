# 0001 — TypeScript, Phaser y Capacitor con la simulación en un Web Worker
Fecha: 2026-11-14 · Estado: aceptada

## Contexto
Juego cozy sistémico en pixel art para móvil, con una simulación de agentes, campos y facciones que debe ser determinista y testeable headless. Equipo de una persona fluida en TypeScript que desarrolla con Claude Code. El riesgo principal del proyecto es el alcance, no el rendimiento.

## Decisión
Monorepo pnpm en TypeScript estricto. La simulación es un paquete puro (`packages/sim`) sin dependencias del DOM ni de Phaser, ejecutado en un Web Worker a tick fijo de 10 Hz. Phaser renderiza e interpreta input en el hilo principal (`packages/game`) y se comunica con la sim mediante comandos tipados y snapshots en `ArrayBuffer` transferible. Capacitor empaqueta el mismo build para iOS y Android. El contenido vive en JSON validado con zod y compilado a un bundle tipado.

## Alternativas descartadas
- Godot 4 con GDScript: mejor techo de render y batería, pero GDScript es entre 10 y 50 veces más lento que JS con JIT para la simulación, lo que obligaría a C# o Rust; el equipo perdería fluidez sin ganar nada decisivo.
- Unity: editor-céntrico, escenas en YAML difíciles para Claude Code, licencia incierta.
- Bevy (Rust): la mejor arquitectura para un mundo sistémico, pero publicar en móvil sigue siendo costoso y la curva es alta para colaboradores.
- PixiJS sin framework: más control, semanas perdidas en lo que Phaser ya resuelve (tilemaps, cámara, input, atlas).

## Consecuencias
- La sim se prueba con Vitest en milisegundos y puede correr cien días headless; Claude Code trabaja en bucle solo.
- Hay que vigilar fill rate (render a 480×270 escalado), asignaciones por frame (pools, typed arrays) y batería (tope de frames, pausa en segundo plano).
- Audio y ciclo de vida necesitan una capa propia por las diferencias entre WKWebView y Chromium.
- iOS requiere Mac, Xcode y cuenta de desarrollador; Android se instala directo.
