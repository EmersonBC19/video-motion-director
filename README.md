# Video Motion Director

Agente y skill global, 100% agnóstico de proyecto, para producir videos de nivel agencia de marketing digital, prototipos visuales de flujos de datos en SVG/3D y tutoriales interactivos con cámara Screen-Studio (*auto-zoom*), capturas reales en Chromium `@2x`, animaciones 60 fps (`HTML/CSS/SVG/WebGL`) y diseño sonoro procedural en **MP4 H.264**.

Diseñado desde este repositorio único y sincronizable hacia **Antigravity** (modelos **Gemini** y **Claude**) y **Claude Code CLI**.

## Estructura

```text
video-motion-director/
├── plugin/                  # Metadatos, reglas y subagente para Antigravity
├── claude/                  # Subagente nativo para Claude Code
├── skill/                   # Fuente maestra compartida
│   ├── SKILL.md             # Flujo creativo (Briefing 5 puntos) + QA visual obligatorio
│   ├── references/          # Presets integrados (marketing, cámara/luz, Figma-3D/SVG) y guía anti-IA
│   └── scripts/             # Motor Chromium 60fps, capturas Playwright y audio SFX
└── sync.ps1                 # Despliega cambios a ~/.gemini y ~/.claude sin duplicar código
```

## Flujo de dirección creativa y presets integrados

El agente ya incorpora la gramática visual de producción sin exigir al usuario escribir comandos tipo `/slash`:
- **Briefing previo de 5 puntos** ([creative-presets.md](skill/references/creative-presets.md)): define objetivo/arquetipo, formato (`16:9`, `9:16`, `4:5`, `1:1`, `4K`), preset visual, duración/idioma/CTA y entregable.
- **Presets integrados**: *Studio Showcase*, *Meta / Social Ad* (con zonas seguras y hook 3s), *Exploded View 3D*, *SVG Data Flow & Actions*, *Blueprint CAD*, *3D Billboard*, *Editorial*, *Cinematic Low Angle* y *Contraluz*.

## Hoja de ruta

Las fases pendientes (render en paralelo y NVENC, contrato de assets y key-art, ComfyUI local, parallax con mapa de profundidad) están en [docs/ROADMAP.md](docs/ROADMAP.md).

## Requisitos locales

- **Node.js** + navegador Chromium de Playwright (`ms-playwright` en cache o Chrome/Edge del sistema).
- **FFmpeg completo** (recomendado: `winget install Gyan.FFmpeg`) para exportar MP4 H.264 60fps con pista de audio AAC. Si no existe, `render_studio.mjs` usa automáticamente el binario recortado de Playwright en formato `.webm`.
- `playwright-core` dentro de los directorios de destino `scripts/` (instalado automáticamente por `sync.ps1`).

## Verificar antes de sincronizar

Suite de humo de punta a punta (audio, render multiformato con BGM/voz, lossless, fuentes incluidas, prototipo HTML y captura con capas + video @2x):

```powershell
cd .\skill\scripts
npm install   # solo la primera vez
npm test      # o: node verify_suite.mjs --keep  (conserva la carpeta temporal)
```

Las fuentes de `skill/scripts/fonts/` (Inter y JetBrains Mono) se distribuyen bajo SIL Open Font License 1.1; ver los `OFL-*.txt` de esa carpeta.

## Benchmark del render (por máquina)

`bench_render.mjs` mide por separado la captura de Chromium (modos por defecto / GPU / software, 1–N páginas en paralelo), la codificación (libx264 frente a NVENC / QSV / AMF, con tamaño y SSIM) y el render real con ambas a la vez. Cada tiempo es la mediana de varias ejecuciones. Al final imprime una recomendación y guarda un informe JSON sin rutas locales.

```powershell
cd .\skill\scripts
node bench_render.mjs --out ..\..\benchmarks\<equipo>.json          # completo: 1080p + 4K (varios minutos)
node bench_render.mjs --quick --out ..\..\benchmarks\<equipo>.json  # rápido: solo 1080p
```

Los informes se versionan en [`benchmarks/`](benchmarks/) para comparar equipos (por ejemplo, `laptop-irisxe-quick.json` frente al PC con GPU dedicada). Cierra otras aplicaciones pesadas mientras corre: el ruido del sistema altera mucho los resultados.

## Actualizar tras editar algo aquí

Edita siempre dentro de esta carpeta (`skill/`, `plugin/` o `claude/`) y ejecuta:

```powershell
.\sync.ps1
```

Esto actualiza simultáneamente:
- `C:\Users\wposs\.gemini\config\plugins\video-motion-director\`
- `C:\Users\wposs\.claude\skills\video-motion-director\`
- `C:\Users\wposs\.claude\agents\video-motion-director.md`

## Uso directo desde terminal

1. Capturar app web real, capas DOM (`dom_layers.json`), video continuo (`--record-video`) y telemetría del cursor (`cursor_track.json`):
   ```powershell
   node "$HOME\.gemini\config\plugins\video-motion-director\skills\video-motion-director\scripts\capture_screen.mjs" `
     --plan plan.json `
     --layers "#sidebar,#hero-card" `
     --record-video `
     --out-dir .\captures
   ```
2. Generar pista de audio SFX estéreo (`click`, `snap`, `pop`, `chime`, `whoosh`, `riser`, `sub`, `type`, con soporte `--bpm` y paneo `pan`):
   ```powershell
   node .\skill\scripts\synth_sfx.mjs --cues cues.json --duration 30 --bpm 120 --out .\audio.wav
   ```
3. Renderizar escena HTML a 60 fps (`--aspect`, `--batch-aspects`, `--lossless`, `--bgm`, `--voiceover` con *auto-ducking*) + fotogramas clave de revisión:
   ```powershell
   node "$HOME\.gemini\config\plugins\video-motion-director\skills\video-motion-director\scripts\render_studio.mjs" `
     --stage .\stage.html `
     --out .\promo.mp4 `
     --aspect 16:9 `
     --lossless `
     --fps 60 `
     --duration 30 `
     --audio .\audio.wav `
     --previews "30,300,900,1500"
   ```
4. Exportar prototipo HTML autocontenido y/o SVG animado de flujo de datos (`FlowGraph`):
   ```powershell
   node "$HOME\.gemini\config\plugins\video-motion-director\skills\video-motion-director\scripts\export_prototype.mjs" `
     --stage .\stage.html `
     --out .\prototype.html `
     --svg-out .\flow.svg `
     --duration 30
   ```
