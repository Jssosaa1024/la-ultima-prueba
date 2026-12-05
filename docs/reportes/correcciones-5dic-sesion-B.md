# Correcciones del 5 de diciembre · sesión B

Alex jugó de nuevo y pidió que el cooperativo dure menos según cuántos empiezan. Todo va en un solo PR, porque los cuatro puntos son el mismo cambio.

## PR de esta sesión

| PR | Qué arregla |
| --- | --- |
| este PR | 1 a 4 · El reloj del cooperativo según cuántos empiezan, la hora de la historia y las pantallas que muestran el tiempo |

## 1 · Cuánto dura la partida

| Jugadores al empezar | Reloj | La noche empieza | El archivo se borra |
| --- | --- | --- | --- |
| 1 (solo) | 40 minutos | 23:59 (como antes) | 00:40 |
| 2 | 25 minutos | 00:15 | 00:40 |
| 3 | 20 minutos | 00:20 | 00:40 |
| 4 | 15 minutos | 00:25 | 00:40 |

- La tabla vive en un solo lugar: `MINUTOS_POR_JUGADORES` y `duracionParaJugadores` en `src/game/reloj.ts`.
- **Se fija al tocar «Iniciar»** con los que están conectados en ese momento. Si después alguien se va, se reconecta o cambia el anfitrión, el tiempo no cambia.
- **Cómo lo sabe cada celular sin tocar el protocolo.** La lista `orden` de la partida queda fija al empezar (T29) y ya viaja en cada foto. La duración sale de cuántos hay en esa lista (`duracionDeFoto` en `src/game/coop/replica.ts`), así que el anfitrión, quien se reconecta y un anfitrión nuevo (T90) llegan al mismo número sin mandar nada más. El protocolo sigue en su versión actual: no hubo que subir `v`.

## 2 · Lo que suponía 40 minutos

| Dónde | Qué pasaba | Qué hace ahora |
| --- | --- | --- |
| Reloj del anfitrión (`src/game/coop/sesion.ts`) | Arrancaba siempre con 40 minutos | Arranca con 25, 20 o 15 y guarda `duracionMs` en la sesión; el tiempo de las pistas se cuenta con esa duración |
| Resync y reconexión (`src/signals/juego-coop.ts`) | — | Cada foto que llega fija el nuevo signal `duracion` (`src/signals/partida.ts`) |
| Migración de anfitrión (`sesionDesdeFoto`) | — | El nuevo anfitrión saca la duración del orden fijo |
| Guardado (`src/game/guardado.ts`) | Solo existe en el modo individual | Sin cambios: el tope de 40 minutos sigue siendo correcto |
| Analítica (`src/signals/analitica.ts`) | Con el reloj corto, `partida_iniciada` en grupo **nunca** se habría contado (pedía que quedaran más de 39 minutos) y el rango final habría salido 15 a 25 minutos más largo | Usa `duracion`. Los rangos (`0-10` … `30-40`) no cambian: la función SQL tiene la misma lista y un grupo cae en los tres primeros |
| Acta y final (`src/ui/finales/`) | «Cerrada a las…» sumaba el tiempo usado a las 23:59, y «Tiempo usado» restaba de 40 | Cuenta desde la hora en que empezó la noche del grupo y resta de su duración. «Tiempo cumplido» sigue cerrando a las 00:40 |
| Sala de espera (`src/ui/coop/SalaDeEspera.tsx`) | No decía nada del tiempo | Con uno solo: «En grupo hay menos tiempo: 25 minutos con 2 jugadores, 20 con 3 y 15 con 4». Con más: «Si empiezan 3, tendrán 20 minutos: entran a las 00:20 y el archivo se borra a las 00:40». Cambia en vivo cuando alguien entra o sale |
| HUD | Ya mostraba lo que quedaba (no suponía 40) | Sin cambios de pantalla |
| Portada (`src/pages/index.astro`) | «40 minutos» y «Solo o en grupo de 2 a 4» | «Solo, 40 minutos» y «En grupo de 2 a 4, de 15 a 25 minutos»; la descripción para compartir dice «hasta 40 minutos» (igual en `Base.astro`) |
| `/docentes` | «Un reloj de 40 minutos» y «40 minutos de juego» | Explica los tiempos del grupo y que se fijan al iniciar; la hora de clase dice «hasta 40 minutos de juego (de 15 a 25 en grupo)» |
| Ficha del reloj de pared (`src/content/fichas.json`) | «Ya es casi medianoche» (falso en grupo) | «El reloj de pared se quedó en las 11:59. El que cuenta el tiempo que te queda es el de arriba de tu pantalla.» Sirve en los dos modos y explica por qué el reloj 3D no avanza |
| Documentos | `AGENTS.md`, `docs/diseno.md` y `docs/historia.md` decían 40 minutos para todos | Dicen los tiempos del grupo (en `AGENTS.md`, solo esa línea: es un archivo compartido) |

## 3 · La historia

Usé la propuesta de Alex: **el archivo se borra siempre a las 00:40 y el grupo llega más tarde.** Es la única opción que no obliga a regrabar: tres líneas de La Voz con audio dicen la hora del borrado («Esta noche, a las 00:40, se borran», «A las 00:40 el archivo se borra…» y «Las 00:40. El archivo se fue…»). Mover el borrado (por ejemplo, a las 00:24 para un grupo que entra a las 23:59) las dejaría mintiendo. Además, la primera frase que oye el grupo ya calza: «Buenas noches. Llegas tarde, como siempre a lo importante».

En solitario la noche sigue empezando a las 23:59 (no a las 00:00) para no tocar la portada, el menú ni la tarjeta de la intro.

**No cambié ninguna frase con audio.** Lo que queda algo raro, para que Alex decida:

1. **«Decidieron en cuarenta minutos»** (`voz-intro-caso-3`) y **«Ahí se decidió todo en cuarenta minutos»** (rectoría). Hablan del jurado de 1991, así que no son falsas en grupo, pero en solitario hacían eco con los 40 minutos del reloj y en grupo ese eco se pierde. El folio del expediente («en cuarenta minutos») es texto y lo dejé igual por la misma razón.
2. **El menú dice «Entras por ella a las 23:59»**. Se ve antes de elegir modo; la hora del grupo la dice la sala de espera. Si Alex prefiere, se puede volver neutra («Entras por ella casi a medianoche»): es texto, sin audio.
3. **El reloj de pared 3D de la portería marca las 11:59** en los dos modos y no avanza. La ficha nueva lo explica («se quedó en las 11:59»). Hacer que marque 12:15, 12:20 o 12:25 en grupo es posible pero toca el motor; no lo hice.
4. **Los finales hablan en singular** («Colocaste los cinco sellos», «te abre la puerta») también en grupo. Viene de antes.
5. **La imagen para compartir** (`public/portada/compartir-1200x630.jpg`, de `npm run capturar-portada`) dice «Cinco salas, cinco máquinas y 40 minutos». Es cierto para el modo solo; regenerarla necesita la captura con Playwright. No la toqué.

## 4 · Coordinación con la sesión C

Le escribí a la sesión C al empezar. Respondió que no toca ninguno de estos archivos y que su punto 5 («mostrar 25/20/15 min en la sala de espera y donde el grupo vea el reloj») queda cubierto por este PR; cuando esté en `main` lo revisa y avisa si falta algo. C toca `PanelMecanismo`, `Dialogo` y las gráficas de la sala 2: no se cruzan con esto.

## Pruebas

- **Unidad, nueva:** `tests/unit/tiempo-grupo.test.ts`, para 1, 2, 3 y 4 jugadores: minutos del reloj y hora de inicio de la noche, hora del acta (inicio, mitad, último minuto, tiempo cumplido y tope), texto de la sala de espera; el anfitrión arranca con 25, 20 o 15 y se agota justo ahí; si alguien se va y vuelve, el grupo de 3 sigue con 20; un anfitrión nuevo conserva los 15 del grupo de 4; volver al menú deja 40 para la próxima partida sola.
- **E2e, nueva:** `tests/e2e/coop-tiempo.spec.ts`. Tres pestañas: la sala de espera anuncia el tiempo con 1, 2 y 3 jugadores, empiezan con 20 minutos y, cuando una se cierra, el reloj no se alarga. Dos pestañas con el reloj del navegador adelantado: a los 25 minutos llega «Tiempo cumplido», el acta dice «Cerrada a las 00:40» y el tiempo usado es 25:00.
- **E2e ajustada:** `tests/e2e/portada.spec.ts` busca los dos datos nuevos de la portada (cambió el texto; la prueba sigue revisando lo mismo).
- **Resultados en local:** formato, lint, `check-budget` y las 1.326 pruebas de unidad en verde. E2e de lo tocado, en celular y escritorio: `coop-tiempo`, `portada`, `docentes`, `coop-espera`, `finales` y `hud` (50 pruebas) en verde. La primera versión de la prueba del reloj adelantado fallaba porque un salto de un minuto hacía caducar la presencia entre pestañas (3,5 s) y el reloj se rehacía; ahora recorre el último minuto en pasos de 2 s. No se saltó ni se desactivó ninguna prueba.
- **Equipo:** dentro de esta carpeta había una copia de trabajo vieja de T92c (`.claude/worktrees/kind-lalande-80028d`, del 21 de noviembre, sin cambios pendientes y ya fusionada) que hacía fallar `npm run lint` y `format:check`. La moví, sin borrarla, a `t01-la-ultima-prueba/worktrees-viejos/`.

## Cómo probarlo en el celular

1. Abre la vista previa del PR en dos celulares (o en el celular y el computador).
2. En uno toca «Crear partida». En la sala de espera debe decir «En grupo hay menos tiempo: 25 minutos con 2 jugadores, 20 con 3 y 15 con 4».
3. En el otro toca «Unirse con código» y escribe el código. En los dos debe cambiar a «Si empiezan 2, tendrán 25 minutos: entran a las 00:15…».
4. Toca «Estoy listo» e «Iniciar». El reloj de arriba debe empezar en 25:00.
5. Toca «Pedir ayuda» en el intercomunicador de la portería y acepten los dos. En el acta debe decir «Cerrada a las 00:15» (o 00:16 si pasó más de un minuto).
6. Con tres celulares el reloj empieza en 20:00 y el acta en las 00:20; con cuatro, 15:00 y 00:25. Solo sigue siendo 40:00.
