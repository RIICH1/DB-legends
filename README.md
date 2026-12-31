# Rama `updates` — Canal OTA de Legends Coach

Esta rama es administrada automáticamente por GitHub Actions (`.github/workflows/build-android.yml`).
No edites `manifest.json` a mano.

- `manifest.json`: servido públicamente vía `raw.githubusercontent.com` para `@capgo/capacitor-updater`.
- `bundle.zip`: copia de respaldo del último bundle web (`dist/`) listo para descarga directa.

Para publicar una nueva actualización web:
1. Cambiá el código web en `main`.
2. Subí el campo `"version"` en `package.json` (SemVer, ej. `1.1.0` → `1.1.1`).
3. Hacé push a `main`.
