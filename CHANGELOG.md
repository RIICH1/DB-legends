# Changelog — Legends Coach

Todos los cambios relevantes de **Legends Coach** (`com.legendscoach.app`).

## [1.1.0] — Espejo de Cuenta + Coach de Diamantes

### Novedades
- **Modelo de datos v2 compatible con v1**: `AccountState` suma campos opcionales (`playerLevel`, `diamonds`, `energy`, `maxEnergy`, `playStyle`, `legendsRanking`, `favoriteCharacterId`). `BackupPayload` exporta en `version: 2` y sigue importando respaldos `v1` sin pérdida de datos mediante valores por defecto seguros.
- **CUENTA como espejo del juego**:
  - Cabecera estilo jugador (`RIICHI` por defecto) con avatar y tres chips editables con stepper (`+`/`−`) y teclado numérico (`inputMode="numeric"`): **Nivel**, **Diamantes** y **Energía (x/max)** con autoguardado debounced (400 ms) en IndexedDB.
  - Hint *"Tocá para editar"* cuando los recursos están en `0`.
  - Fila de sinergias: **Tag principal**, selector segmentado **Estilo de juego** (`Casual` / `Competitivo` / `Hardcore`) y toggle **Legends Ranking** (`SÍ` / `NO`).
  - KPIs de caja (`Unidades`, `Prom. ★`, `ULTRA`, `LL`) estilizados con color de acento según rareza.
- **MI CAJA más intuitiva**:
  - Estado vacío claro con CTA principal *"Agregar mi primer personaje"* y sugerencia de búsqueda por nombre o código.
  - Tarjetas de unidades propias con **mini-stats proyectadas** (`HP → 4.5k`, ataque máximo, `powerScore`) usando `calculateStatProjection` y badge de estado (`jugar` / `potenciar` / `banca` / `evitar`).
  - Selector de orden por **Poder** o **Nivel**.
  - **Bottom-sheet** deslizante para editar nivel (`1–5000`, paso 100 + input numérico), estrellas (`1–14`), Zenkai (`0–7`), switch Arts Boost y 3 ranuras de equipamiento por selector (`select`).
- **HOY como coach de diamantes**:
  - Banner *"Rutina de hoy"* con cálculo de diamantes fijos estimados ganables hoy y barra de progreso (`X/Y`).
  - Tareas diarias reales (Misiones diarias, Historia, Arena PvP, Eventos, Anuncios de energía y Daily login) con recompensa estimada y botón **"¿Cómo?"** que despliega 2–3 pasos concretos.
  - Celebración con **confetti en CSS puro** (sin dependencias nuevas) y mensaje *"¡Diamantes asegurados! 💎"* al completar la rutina.
- **UX y accesibilidad**:
  - Indicador amarillo activo y transiciones suaves en la navegación inferior.
  - Skeletons de carga mientras hidrata IndexedDB (sin spinner bloqueante).
  - Áreas táctiles mínimas de `44px`, `inputMode="numeric"` en inputs numéricos y `aria-label` en botones de ícono.

### Sin cambios
- `src/utils/statsCalculator.ts` y `src/components/CharacterStatProjection.tsx` se reutilizaron sin alteraciones.
- `appId`: `com.legendscoach.app`, fondo OLED `#000000`, sin dependencias nuevas ni APIs externas.

## [1.0.0] — Primer Release (MVP)
- Base móvil offline-first con IndexedDB (`HOY`, `MI CAJA`, `CUENTA`).
- Calculador de proyección de stats (`1000`–`5000`) con bonos fijos y porcentuales de equipamiento.
- Exportación/importación de respaldos JSON y workflow de GitHub Actions para APK Android.
