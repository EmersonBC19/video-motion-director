# Hoja de ruta — Video Motion Director

Fases pendientes para dos líneas de trabajo: **rendimiento del render en GPU dedicada** y **assets visuales generados (key-art)**. Unifica las propuestas "Key-Art & 3D Billboard Hybrid" y "GPU & VRAM 8 GB Profile" tras su revisión.

## Estado

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Correcciones de la revisión: capas DOM duplicadas, grabación @2x, avisos de `syncVideo`, fuentes OFL incluidas, `verify_suite.mjs`, agentes alineados | ✅ En `main` |
| 1 | `bench_render.mjs`: captura, codificación y render real por máquina | ✅ En `main` · falta el informe del PC |
| 2 | Render en paralelo + codificación por hardware | ⏳ Bloqueada por el informe del PC |
| 3 | Contrato de assets + helpers de key-art | 🔜 Lista para empezar |
| 4 | Generadores opcionales (ComfyUI local) | 🔜 Después de la fase 3 |
| 5 | Parallax 3D con mapa de profundidad (WebGL) | 🔜 Después de la fase 3 |

Las fases 2 y 3–5 son independientes y pueden avanzar en paralelo.

## Decisiones ya tomadas

- **Uso comercial.** Los videos son material de marketing de la empresa: solo se admiten modelos y pesos con licencia que permita uso comercial.
- **Los renders finales se hacen en el PC con GPU dedicada** (RTX 5060, 8 GB VRAM). El portátil (Intel Iris Xe) debe seguir funcionando, degradando con elegancia lo que dependa de la GPU.
- **Generar y renderizar son pasos separados.** El stage consume assets ya generados y guardados; quién los genere (ComfyUI, el generador de Antigravity o el usuario) es intercambiable. Así el mismo stage produce el mismo video, y Claude Code (que no genera imágenes) puede usar el flujo igual que Antigravity.
- **Todo lo generado por IA es opcional.** La identidad del skill es evitar el "look IA": solo se activa cuando el usuario lo pide.

## Requisitos transversales

Aplican a todas las fases que introducen assets generados o dependencia de GPU:

1. **Licencias registradas.** Cada asset guarda qué modelo lo produjo y su licencia (ver fase 3). No se incluyen plantillas con modelos de licencia no comercial.
2. **Reproducibilidad.** Los assets se guardan junto al stage con prompt, modelo y semilla; re-renderizar nunca regenera.
3. **Sin texto en imágenes generadas.** Todo lo que se lee (UI, titulares, diagramas) se dibuja con HTML/SVG. El QA visual revisa cada placa en busca de pseudo-letras.
4. **Resolución suficiente.** Una placa debe cubrir el formato del render más el margen de parallax; si no alcanza, se escala (Real-ESRGAN) o se avisa.
5. **Privacidad.** Los prompts derivados de un repo privado no salen a servicios externos sin permiso explícito del usuario. ComfyUI local es la opción por defecto.
6. **Seguridad.** Solo se ejecutan workflows de ComfyUI incluidos en este repo; nunca workflows descargados ni nodos personalizados no revisados.
7. **Sin imitar campañas.** Se toma la técnica (breakout, valla iluminada), no la marca ni un anuncio reconocible.

---

## Fase 2 — Render en paralelo y codificación por hardware

**Bloqueada hasta tener `benchmarks/pc-rtx5060.json`.** Para generarlo, en el PC:

```powershell
git pull
cd skill\scripts; npm install
node bench_render.mjs --out ..\..\benchmarks\pc-rtx5060.json
```

**Qué sabemos por el portátil** (`benchmarks/laptop-irisxe-quick.json`, 1080p):

- 1 → 2 páginas en paralelo: la captura pasa de ~12 a ~27 fps.
- Con libx264 codificando a la vez, esos ~27 fps caen a ~17 (**~37% perdido por competencia de CPU**): un encoder por hardware puede acelerar porque libera CPU, no porque codifique más rápido.
- Captura PNG sin pérdidas: ~3 fps, unas 5 veces más lenta que JPEG.
- Chromium ya usa la GPU por defecto (ANGLE D3D11), y sus píxeles difieren de los del render por software.

**Cómo decidir con el informe del PC:**

| Si el informe muestra… | Entonces |
|---|---|
| La captura escala con más páginas | Implementar `--workers N` |
| El pipeline con NVENC supera a libx264 en >15% | Añadir `--hw nvenc` |
| La pérdida de SSIM de NVENC frente a libx264 es visible en una revisión visual | NVENC solo para previsualizaciones; libx264 para la versión final |
| El modo `gpu-flags` captura más rápido que `default` | Valorar esos parámetros como predeterminados en el PC |

**Alcance previsto:**

- `render_studio.mjs --workers N`: N páginas renderizan fotogramas intercalados (`i % N`); un escritor los envía a FFmpeg estrictamente en orden, con memoria acotada. Compatible con `--batch-aspects`, `--previews` y la detección de texto desbordado.
- `render_studio.mjs --hw auto|nvenc|qsv|amf|cpu` y `--codec h264|hevc|av1`. Detección con codificación de prueba real (como en `bench_render.mjs`), con reintentos y caída automática a libx264 si el encoder falla. Predeterminado: libx264 para la versión final.
- `verify_suite.mjs`: casos para `--workers 2` (el resultado debe ser idéntico, fotograma a fotograma, al de 1 página) y para la caída de `--hw` a libx264.

**Fuera de esta fase:** QSV en el portátil (inestable: falla a mitad del render con el driver actual).

---

## Fase 3 — Contrato de assets y helpers de key-art

**No depende del benchmark.** Base para las fases 4 y 5.

**Contrato `assets.json`** (junto al `stage.html`):

```json
{
  "assets": [
    {
      "id": "bg-studio",
      "kind": "plate",
      "file": "assets/bg-studio_16x9.png",
      "aspect": "16:9",
      "width": 3840,
      "height": 2160,
      "origin": "comfyui | antigravity | user",
      "model": "flux1-schnell",
      "license": "Apache-2.0",
      "prompt": "dark studio, rim light, no text",
      "seed": 1234,
      "createdAt": "2026-11-27T00:00:00Z"
    }
  ]
}
```

`kind`: `plate` (fondo), `depth` (mapa de profundidad), `cutout` (recorte con alfa), `texture`.

**Helpers en `studio_kit.js`:**

- `loadAssets(manifestUrl)`: lee y valida `assets.json`.
- `mountBackgroundPlate(el, asset, { aspect, overscan })`: encuadre por formato, margen para parallax y **aviso si la resolución no cubre el render** (vía consola, que `render_studio` ya reenvía).
- `updateParallaxLayers(layers, t | camState)`: planos con factor de profundidad (por ejemplo 0,35× / 1,0× / 1,3×).
- `createBrushRibbon(svgEl, opts)`: cintas con efecto pincel y corte diagonal, animables.
- `createSideBadges(el, items, t)`: badges laterales con icono y entrada escalonada.

**Documentación y QA:**

- Preset opcional **Commercial Key-Art** en `creative-presets.md` (iluminación de estudio, tipografía inclinada de alto contraste, pinceladas SVG, sombras de contacto, breakout 3D). Se activa solo a petición del usuario.
- SKILL.md: paso de QA para revisar cada placa (pseudo-texto, resolución, coherencia de la dirección de la luz con las sombras CSS).
- `verify_suite.mjs`: stage de ejemplo con `assets.json`, comprobación del aviso de resolución insuficiente y de que la exportación del prototipo incrusta las placas.

**Antigravity** puede rellenar `assets.json` con su generador; **Claude Code** con imágenes del usuario o de la fase 4.

---

## Fase 4 — Generadores opcionales (ComfyUI local en el PC)

**Objetivo:** producir assets de la fase 3 en la RTX 5060 sin meter PyTorch/CUDA en este repo.

**Alcance:**

- `vram_bridge.mjs`: cliente de ComfyUI en `127.0.0.1:8188`. Encola plantillas fijas, espera el resultado, guarda el archivo y escribe su entrada en `assets.json` (modelo, licencia, prompt, semilla).
- Plantillas fijas en el repo (`skill/comfyui/*.json`), calibradas para 8 GB sin OOM: profundidad, recorte, fondo, escalado.
- Detección: si ComfyUI no responde o no hay VRAM suficiente, el agente omite el paso y sigue con assets existentes o del usuario. Nunca bloquea el render.
- `references/vram-workflows.md`: instalación, modelos admitidos y límites de 8 GB.

**Modelos candidatos** (verificar la licencia exacta de los **pesos** antes de incluir cada plantilla):

| Uso | Candidato | Licencia a verificar |
|---|---|---|
| Fondos | FLUX.1 schnell | Apache-2.0 |
| Profundidad | Depth Anything V2 **Small** | Apache-2.0 (las variantes Base/Large no son comerciales) |
| Recorte | BiRefNet | MIT |
| Escalado | Real-ESRGAN | BSD-3-Clause |
| Tiempos por palabra | Whisper | MIT |

**Excluidos por licencia:** FLUX.1 dev, SDXL Turbo, BRIA RMBG y TTS con licencia no comercial (por ejemplo XTTS).

**Antes de empezar:** comprobar en el PC que PyTorch y los nodos de ComfyUI usados soportan Blackwell (CUDA 12.8 o superior).

---

## Fase 5 — Parallax 3D con mapa de profundidad (WebGL)

- `createDepthParallaxPlane(canvas, imageSrc, depthSrc, opts)` en `studio_kit.js`: desplaza la imagen según su mapa de profundidad para un movimiento de cámara con volumen. Determinista: el resultado depende solo de `t` y de la cámara.
- Fallback sin mapa de profundidad: gradiente o plano simple.
- `createShaderBackdrop()` opcional: fondos procedurales (ruido orgánico, luz volumétrica) sin banding.
- Pensado para renderizar en el PC; en el portátil debe funcionar (más lento) o degradar a parallax por capas de la fase 3.
- `verify_suite.mjs`: render corto con mapa de profundidad sintético.

---

## Fuera de alcance

| Propuesta | Motivo |
|---|---|
| Generación de video (image-to-video 1–2B cuantizado) | Clips cortos de ~480p; desentonan junto a UI nítida en 1080p/4K |
| Interpolación RIFE en el stage | El renderer ya genera 60 fps reales |
| Modelos de imagen o voz no comerciales | Uso comercial confirmado |
| `image-generator` llamado desde el subagente de Claude Code | La herramienta no existe en Claude Code; se cubre con el contrato de assets |
