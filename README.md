# Legends Coach — APK Android (Capacitor + GitHub Actions)

Asistente móvil de cuenta para **Dragon Ball Legends** (`com.legendscoach.app`).  
La app web se empaqueta como APK nativo con **Capacitor 6** (sin depender de PWA ni del navegador), con pantalla vertical fija, fondo negro puro (`#000000`), ícono/splash generados desde el catálogo real y permiso mínimo (`INTERNET`).

---

## 1. Descargar e instalar el APK desde GitHub Actions (en el celular)

1. Abrí tu repositorio en **GitHub** desde el navegador del celular.
2. Tocá la pestaña **Actions**.
3. Entrá al último run verde de **Build Android APK** (o ejecutalo a mano con **Run workflow** en la rama `main`).
4. Bajá hasta la sección **Artifacts** y tocá **`legends-coach.apk`** para descargarlo.
5. Descomprimí el `.zip` que descarga GitHub (con *Files* o tu explorador de archivos) para obtener `legends-coach.apk`.
6. Tocá `legends-coach.apk` y aceptá **Instalar** (si Android pregunta, permití *"Instalar apps desconocidas"* para tu app de archivos).

> **Primera prueba recomendada:** instalá el APK, cargá 2 o 3 personajes en `MI CAJA`, cerrá la app por completo, volvé a abrirla y confirmá que siguen ahí antes de cargar toda tu caja.

---

## 2. Cómo actualizar SIN perder MI CAJA

- La app usa siempre el mismo `appId`: **`com.legendscoach.app`**.
- **Nunca desinstales** la app antes de actualizar: descargá el APK nuevo e instalalo **encima**.
- **Clave importante para GitHub Actions:** las máquinas de GitHub son nuevas en cada run, así que si no se guarda la firma en *Secrets*, Gradle genera un `debug.keystore` distinto cada vez y Android rechaza instalar encima. Para garantizar **siempre la misma firma**:
  1. Generá un keystore debug una sola vez en tu compu (o usá tu `~/.android/debug.keystore` existente):
     ```bash
     keytool -genkey -v -keystore debug.keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
     ```
  2. Convertilo a base64:
     ```bash
     base64 -w 0 debug.keystore
     ```
  3. Pegá ese texto en GitHub → **Settings → Secrets and variables → Actions → New repository secret**:
     - Name: `ANDROID_DEBUG_KEYSTORE_BASE64`
     - Value: el texto base64.
  - No subas nunca el archivo `.keystore` al repositorio.

---

## 3. Exportar e importar respaldo (JSON)

Todo se guarda automáticamente en **IndexedDB** dentro del WebView (sin botón *Guardar*), y además podés llevar una copia externa:

- **Exportar:** entrá a **`CUENTA → Respaldo de tu caja (JSON) → Exportar / Compartir JSON`**. En Android se abre el menú nativo de compartir para mandarlo a **WhatsApp** (por ejemplo a tu chat propio) o **Google Drive**.
- **Importar:** entrá a **`CUENTA → Importar archivo JSON`**, elegí el `.json` guardado y se restaura toda tu cuenta y `MI CAJA` automáticamente.
- La app te avisa en `HOY` y `CUENTA` si llevás **más de 7 días** sin exportar un respaldo.

---

## 4. Cómo pasar a versión Release firmada (sin subir la clave al repo)

`android/app/build.gradle` ya está preparado para firmar `release` leyendo únicamente variables de entorno:

1. Creá tu keystore privado (fuera del repo):
   ```bash
   keytool -genkey -v -keystore legends-coach-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias legendscoach
   ```
2. Guardá en **GitHub Secrets**:
   - `ANDROID_KEYSTORE_BASE64` (`base64 -w 0 legends-coach-release.jks`)
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (`legendscoach`)
   - `ANDROID_KEY_PASSWORD`
3. En `.github/workflows/android.yml`, decodificá `ANDROID_KEYSTORE_BASE64` a un archivo temporal (`$RUNNER_TEMP/release.jks`), exportá `ANDROID_KEYSTORE_PATH` y cambiá `./gradlew assembleDebug` por `./gradlew assembleRelease`.
4. **No commitees nunca** archivos `.jks`, `.keystore` ni contraseñas.

---

## Scripts útiles

- `npm run build` — Compila la web en `dist/`.
- `npm run cap:sync` — Copia `dist/` y plugins dentro de `android/`.
- `npm run build:android` — Ejecuta `build` + `cap:sync` en un paso.

---

## 5. Auto-update: cómo publicar un update web (OTA sin reinstalar APK)

La app integra **`@capgo/capacitor-updater`** en modo **self-hosted**, leyendo el manifest público desde la rama `updates`:

```text
https://raw.githubusercontent.com/RIICH1/DB-legends/updates/manifest.json
```

> **Nota técnica:** como `raw.githubusercontent.com` rechaza peticiones `POST`, la verificación en `src/hooks/useAutoUpdater.ts` usa **`GET`** directo contra `manifest.json`, descarga con validación SHA-256 y aplica el bundle al reiniciar con `CapacitorUpdater.reload()` (conservando intacto IndexedDB / **MI CAJA**).

### Flujo para publicar cambios web
1. **Primera vez solamente:** instalá el APK que incluye `@capgo/capacitor-updater`.
2. Hacé tus cambios en React / TypeScript / Tailwind.
3. Subí el campo `"version"` en `package.json` (SemVer, ej. `1.1.0` → `1.1.1`). **Si no subís la versión, la app asume que ya está al día.**
4. Hacé `git push origin main`.
5. GitHub Actions genera `bundle.zip`, calcula su checksum SHA-256, lo sube al release `web-latest` (con copia de respaldo en la rama `updates`) y actualiza `manifest.json`.
6. La próxima vez que abras la app en tu celular, descarga el update en segundo plano y muestra el banner amarillo **"Reiniciá para aplicar la actualización"** con botón **Reiniciar**.

> **Cuándo SÍ hace falta un APK nuevo:** solo cuando agregás plugins nativos, cambiás permisos, ícono, splash o `capacitor.config.json`.

