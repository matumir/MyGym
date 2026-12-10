# Gym

Rutinas de gimnasio y registro de entrenamientos, pensado para la **sobrecarga progresiva**:
cada vez que repetís un ejercicio la app te muestra lo que hiciste la vez anterior, serie por serie.
Todo se guarda en el teléfono, funciona sin internet y no pide cuenta ni permisos.

## Qué hace

### Rutinas
- Crear, editar, duplicar y eliminar rutinas.
- Los ejercicios se eligen **por grupo muscular** (pecho, espalda, hombros, bíceps, tríceps, piernas,
  glúteos, gemelos, abdomen, antebrazos y cardio) o con el buscador. Son 119, cada uno con su foto.
- A cada ejercicio se le ponen **series** y **repeticiones** objetivo (o segundos para la plancha,
  minutos para el cardio), y se ordenan con las flechas.
- Si falta alguno, se crea un **ejercicio propio** (nombre, grupo y cómo se anota).
- *Usar rutinas de ejemplo* carga tres rutinas para arrancar (se pueden editar o borrar).

### Entrenar
- **Entrenar** en una rutina abre el registro con la **fecha de hoy**, que se anota sola
  (tocándola se puede cambiar, por si lo cargás después).
- En cada serie se anotan los **kg** y las **repeticiones**, y se tilda ✓.
- Si el ejercicio ya se hizo antes, aparece:
  - **Última vez**: la fecha y todas las series de ese día (60 × 8 · 60 × 8 · 60 × 7…).
  - Una columna **Anterior** al lado de cada serie; tocándola se copia.
  - Una sugerencia: si la vez pasada cumpliste el objetivo en todas las series, *probá con 2,5 kg más*;
    si no, *repetí el peso y buscá las reps*.
  - Los campos vacíos muestran en gris lo de la vez anterior: tildar ✓ sin escribir nada lo repite.
  - Al tildar, ▲ verde si superaste la misma serie de la vez anterior (más peso, o igual peso y más reps), ▼ si no.
  - Aviso de **récord** cuando levantás más peso que nunca en ese ejercicio.
- Al tildar una serie arranca el **descanso** (1:30 por defecto; se cambia en Ajustes o se apaga),
  con −15 / +15 / Saltar, y suena y vibra al terminar.
- Se pueden agregar o quitar series y ejercicios en el momento, y *Guardar estos ejercicios en la rutina*.
- Se puede salir y volver: el entrenamiento en curso queda arriba con **Continuar**, aunque se cierre la app.
- **Terminar entrenamiento** lo guarda y muestra duración, series, volumen (kg × reps), la comparación con la
  vez anterior y los récords. Las series que quedaron vacías no se guardan.

### Historial y ejercicios
- **Historial**: entrenamientos de la semana, del mes y en total, y la lista por mes. Cada uno se puede
  ver, **corregir** o eliminar.
- **Ejercicios**: el catálogo con buscador. Cada ejercicio muestra sus dos fotos (inicio y final del
  movimiento), la mejor serie, el 1RM estimado y todas las veces que lo hiciste.

## Cómo obtener el APK

### En la computadora (una sola vez)
1. Creá un repositorio nuevo en **github.com/new** (puede ser privado).
2. Subí esta carpeta:
   ```
   cd Gym
   git init && git add . && git commit -m "Gym"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/gym.git
   git push -u origin main
   ```
3. Se compila sola en unos 5 minutos (pestaña **Actions**).

### En el celular
1. Entrá al repo → **Releases** → la última → tocá `gym.apk`.
2. Abrí el archivo. Si Android pide permiso: **Configuración → Permitir de esta fuente → Instalar**.
3. Si aparece Play Protect: **Instalar de todas formas** (pasa porque no viene de Play Store).

Para las versiones siguientes alcanza con `git push`: se compila sola y aparece un Release nuevo.

### Clave de firma del APK
Android sólo instala una versión nueva encima de la anterior si las dos están firmadas con la misma clave.
Igual que en las otras apps, conviene cargar una clave fija en
**GitHub → Settings → Secrets and variables → Actions → New repository secret**:
- `ANDROID_KEYSTORE_BASE64`: el archivo de la clave pasado a base64.
- `ANDROID_KEYSTORE_PASSWORD`: su contraseña (el alias de la clave tiene que ser `gym`).

Para generar la clave (una sola vez, con el `keytool` que viene con Java):
```
keytool -genkeypair -v -keystore gym.keystore -alias gym -keyalg RSA -keysize 2048 -validity 10000
```
Usá la misma contraseña para el archivo y para la clave. Guardá el archivo y la contraseña en un lugar seguro
y **no** los subas al repositorio (`.gitignore` ya ignora `*.keystore`).

Mientras esos secretos no estén cargados, la compilación funciona igual pero firma con una clave de debug que
GitHub guarda en su caché: sirve para probar, pero si esa caché se pierde hay que desinstalar la app una vez
(**se pierden los entrenamientos guardados**) antes de instalar la versión siguiente.
Cada compilación sube sola el número de versión (`1.0.<número de compilación>`).

### En iPhone (versión web)
iPhone no instala APKs: se usa la versión web, que se publica sola en cada `git push`
(`.github/workflows/web.yml`) en `https://<tu-usuario>.github.io/<nombre-del-repositorio>/`.
La primera vez, después del primer `git push`, activá **Settings → Pages → Branch: `gh-pages`** en el repositorio
(en un repositorio privado, Pages necesita un plan pago de GitHub: o se hace público, o se usa sólo el APK).
1. Abrila en **Safari**, tocá **Compartir** y después **Agregar a pantalla de inicio**.
2. Queda con su ícono, se abre a pantalla completa y funciona sin internet.

Cuando hay una versión nueva, la app muestra *Hay una versión nueva · Actualizar*.

## Probarla en la computadora
```
npx serve www
```
y abrir la dirección que muestra. Con las herramientas del navegador en modo teléfono se ve como en el celular.

## Dónde está cada cosa
- `www/app.js` — toda la app: lo guardado en el teléfono, navegación, rutinas, entrenamiento, historial.
  Arriba de todo está explicado cómo se guardan los datos.
- `www/ejercicios.js` — grupos musculares y catálogo de ejercicios. Para sumar uno: una línea en `CATALOGO`
  y sus dos fotos en `www/img/ej/<id>-0.jpg` (inicio) y `<id>-1.jpg` (final). No cambiar los `id` existentes:
  las rutinas y los registros guardados los usan.
- `www/img/ej/` — fotos de los ejercicios, de [Free Exercise DB](https://github.com/yuhonas/free-exercise-db)
  (dominio público), achicadas a 400 px.
- `www/app.css` — estilos (mismo cromo que «Mis Gastos», «ARAC Partidos» y «Anotador»).
- `www/sonidos.js` — sonidos sintetizados (se apagan en Ajustes).
- `www/manifest.webmanifest`, `www/sw.js`, `www/pwa.js`, `www/icons/` — versión web instalable (PWA).
- `scripts/preparar-web.mjs` — arma la versión web en `dist/`.
- `android/` — proyecto Android (Capacitor 7). `MainActivity.java` mantiene la pantalla encendida y hace que
  el botón Atrás cierre la pantalla abierta en vez de salir de la app.

## Importante
Los entrenamientos viven sólo en el teléfono: si se desinstala la app o se borran sus datos, se pierden.
