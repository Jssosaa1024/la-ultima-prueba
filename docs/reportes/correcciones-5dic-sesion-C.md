# Correcciones del 5 de diciembre · sesión C

Alex jugó de nuevo en el celular y en el PC. A esta sesión le tocaron cinco puntos del panel de las máquinas. Los puntos 1 a 4 van en un solo PR (`claude/correcciones-5dic-sesion-c-b1b1a8`), porque todos rehacen el mismo panel. La cámara libre de la sesión A (#197) y el tiempo del cooperativo de la sesión B (#198) llegaron a `main` mientras trabajaba: el aviso de la cámara va en este PR y el punto 5 ya lo dejó resuelto B.

## Resultado

| Punto | Antes | Ahora |
| --- | --- | --- |
| 1 · Texto del ejercicio | La situación se recortaba a dos renglones y la anotación del cuaderno a tres, con «… más ▾ / ▴ menos» | Sale completo desde el inicio. Si no cabe, la columna se desplaza con el dedo, la rueda o el teclado (flechas, Re Pág/Av Pág, Inicio, Fin), con una barra fina ámbar siempre a la vista |
| 2 · Gráficas de la sala 2 | «cm» encima del «60», «0» encima del «0 s», «campana» y «15 s» cortados por el borde | Cada texto tiene su lugar calculado: nada se cruza ni se sale, en 740×360, 915×412 y 1280×720. Dos pruebas lo vigilan |
| 3 · Panel al accionar | El panel se escondía en una pestaña «◀ Mirando…» mientras la máquina se movía | El panel sigue en su franja con «La máquina está trabajando: mírala a la izquierda.» y los controles quietos; la máquina se mueve a la izquierda. «Ver» sigue escondiéndolo a mano. La primera vez sale «Arrastra para girar la cámara» y, con la cámara girada, el botón «Volver al encuadre» |
| 4 · Al fallar | La respuesta de la máquina reemplazaba al enunciado (en la sala 5 ya no se podía leer la placa) | El enunciado queda siempre arriba y la respuesta va justo debajo, en todas las salas |
| 5 · Tiempo en grupo | — | Lo hizo la sesión B (#198): la sala de espera dice «Si empiezan 3, tendrán 20 minutos…» y el reloj de arriba arranca en 25, 20 o 15. No hizo falta nada más |

## Pruebas

- Unidad: formato, lint, `check-budget` y todas las pruebas de unidad en verde, con dos archivos nuevos (`graficador-textos.test.ts` y `aviso-camara.test.ts`) y casos nuevos de franja en `caja-fuerte.test.ts` y `urna-3d.test.ts`.
- e2e completa (celular y escritorio): 334 pasaron en la primera corrida. Fallaron 4, todos en celular:
  - `coop-senal` y `coop-pasillo` pasaron al repetirlos (dependen de cuatro o dos pestañas con WebGL por software y el equipo estaba ocupado con otras sesiones).
  - `orientacion` («los botones de un panel de máquina quedan a la vista») tenía dos problemas. El rodillo, ahora más abajo porque el texto sale completo, quedaba recortado medio píxel al desplazarlo a la vista: el cuerpo del panel tiene ahora `scroll-padding-block: 8px`, y un botón que llega con el foco o el teclado queda entero. Además, la prueba revisaba `.dialogo-titulo`, que en franja está escondido a la vista desde las correcciones del 25 nov (solo lo lee el lector de pantalla) y por eso fallaba también en `main`. Ahora revisa la cabecera y el botón «Cerrar», que es lo que se ve.
  - `coop-presupuesto` (4 jugadores y sus señales) falla igual en `main` sin este PR, en el mismo paso (la señal de un jugador no llega a la pantalla de Jaguar antes de 45 s). No lo toca este PR; queda anotado para la sesión del cooperativo (T05e).
- Ninguna prueba se saltó ni se desactivó.

## Cómo quedó cada punto

### 1 · Texto completo y columna que se desplaza

- Se quitó `Recortable` de `PanelMecanismo.tsx`: la situación y la anotación del cuaderno son párrafos normales.
- `Dialogo.tsx`, en franja: el cuerpo va dentro de `.dialogo-cuerpo-marco` y, si no cabe, aparece `.dialogo-barra` (4 px, ámbar, a la derecha). Es propia porque en Android y en iPhone la barra del navegador solo se ve mientras se desplaza; la del navegador se esconde para no ver dos. No tapa los toques.
- Teclado: con el foco en el panel o en un botón, las flechas, Re Pág/Av Pág, Inicio y Fin desplazan la columna.
- En 740×360 los botones de la cabecera (Pista, Ver, ✕) y el del pie (accionar, Seguir, Volver a la sala) siempre se ven: el pie y la cabecera no se desplazan, solo el cuerpo. La e2e `capturas-franja.spec.ts` lo revisa en las cinco salas, con la pista abierta, con la gráfica y con la respuesta.
- La letra sigue en 14 px o más (`tema.test.ts`).

### 2 · Gráficas de la sala 2

- Nuevo `src/ui/mecanismos/tanques/diseno-graficador.ts` (puro): decide dónde va cada texto del graficador. Los números de los ejes van fijos (el «0 s» y el «15 s» alineados hacia adentro); la unidad «cm», «campana», «línea roja» y las marcas «ayer» prueban varios lugares y se quedan en el primero donde caben sin cruzarse con nada.
- La letra va a 20 unidades del dibujo en todas partes (antes 9 fuera de la franja y 20 dentro, con un dibujo pensado para 9). Como el SVG se escala con la columna, lo que no se cruza en 740×360 tampoco se cruza en una pantalla más ancha ni en escritorio.
- Pruebas: `tests/unit/graficador-textos.test.ts` revisa las tres etapas, con y sin la hoja de ayer, y la campana en cada segundo de 0 a 15. `capturas-5dic.spec.ts` revisa en el navegador, con las cajas reales de cada texto (`getBBox`), que nada se cruce ni se salga del `viewBox` y que la letra se vea a 14 px o más, en 740×360, 915×412 y 1280×720.

### 3 · El panel no se esconde al accionar

- `trabajando` ya no recoge el panel: bloquea los controles, esconde el botón de accionar y muestra «La máquina está trabajando: mírala a la izquierda.» hasta que termina la animación (los tiempos siguen en `marco/recoger.ts`). Lo que respondió la máquina aparece al terminar, no antes.
- Los tanques: durante la corrida, el reloj «Corriendo: N de 10 segundos.» ahora se ve en la franja.
- La mano de la urna y la caja fuerte esperaban a que el panel se recogiera. Ahora esperan a `maquinaALaVista` (nuevo en `src/signals/interfaz.ts`): sin panel, con el panel en franja o recogido.
- Si el jugador tocó «Ver», el panel se queda escondido aunque llegue una respuesta (por ejemplo, de otro jugador en el cooperativo).
- **Aviso de la cámara** (`src/ui/mecanismos/marco/AvisoCamara.tsx`): sobre la escena, a la izquierda del panel y abajo, para no tapar la máquina. Sale la primera vez que una máquina queda encuadrada, se va al arrastrar o a los 8 s, y no vuelve a salir en ese equipo (`lup:aviso-camara` en `localStorage`, con `try/catch`; solo vale `'1'`). Con la cámara girada (`camaraGirada` de la sesión A) aparece «Volver al encuadre» abajo a la derecha de la escena, que llama a `volverAlEncuadre()`. Ninguno tapa el arrastre: solo el botón recibe toques.

### 4 · El enunciado no desaparece al fallar

- Se quitó `conRespuesta` y la regla que escondía la situación. En la franja el orden es: enunciado, respuesta de la máquina, controles.

## Coordinación con las otras sesiones

- **Sesión A** (cámara libre, #197): expone `camaraGirada` y `volverAlEncuadre()` en `src/signals/motor.ts` y dejó el aviso y el botón para esta sesión. Su cambio de `pointer-events` en `dialogo.css` se conservó al fusionar. Su PR 3 tocará `urna.ts` (fichas): no choca con `maquinaALaVista`.
- **Sesión B** (tiempo en grupo, #198): cubre el punto 5. El reloj del HUD ya mostraba lo que queda, así que en grupo arranca en 25, 20 o 15 minutos; la sala de espera dice cuántos minutos tendrán según cuántos estén.
- Archivos compartidos que toca este PR: `src/signals/interfaz.ts` (solo agrega `maquinaALaVista`) y `src/ui/paneles/Dialogo.tsx` y `dialogo.css` (marco del cuerpo, barra y `escena` en franja).

## Capturas

En `docs/capturas/correcciones-5dic-c/`, `antes/` (main antes de este PR) y `despues/`:

- `s1-texto-*`: la etiquetadora al abrir.
- `s5-abierto-*`, `s5-accionando-*` y `s5-fallo-*`: la urna con 5 azules y 3 amarillas, al tirar de la manija y al fallar.
- `s2-grafica-1-*` y `s2-grafica-3-*`: la gráfica de las estaciones 1 y 3 (con la hoja de ayer).
- Solo en `despues/`: `s1-texto-abajo-*` (la columna desplazada hasta el final con la tecla Fin), `camara-aviso-*` y `camara-girada-*` (el aviso y el botón «Volver al encuadre»).

Cada una en 740×360 y 1280×720; las gráficas, también en 915×412.

## Cómo probarlo en el celular

Vista previa: `https://correcciones-5dic-sesion-c.la-ultima-prueba-duz.pages.dev/jugar`, con el celular en horizontal.

1. «Jugar solo». En la sala 1, toca la etiquetadora y «Usar». El enunciado sale completo, sin «… más ▾». A la izquierda, abajo, aparece una vez «Arrastra para girar la cámara».
2. Arrastra el dedo sobre la escena: la cámara gira alrededor de la máquina, el aviso se va y aparece «Volver al encuadre» abajo a la derecha de la escena. Tócalo: la cámara vuelve a su lugar.
3. Si el panel no cabe, desliza el dedo sobre él: el texto sube y la barrita ámbar de la derecha muestra por dónde vas. Los botones de arriba (Ver, ✕) y el de abajo (Bajar la palanca) no se mueven.
4. Elige un rodillo equivocado y baja la palanca: el panel se queda a la derecha con «La máquina está trabajando: mírala a la izquierda.» y la máquina imprime a la izquierda. Al terminar, el enunciado sigue arriba y lo que hizo la máquina sale debajo.
5. «Ver» todavía esconde el panel; la pestaña de la derecha lo trae de vuelta.
6. En la sala 2, abre la gráfica (estación 1 y estación 3, con la hoja de ayer): ningún número ni rótulo se monta sobre otro ni se corta en el borde. Al bajar la palanca, el reloj «Corriendo: …» se ve en el panel.
7. En la sala 5, tira de la manija con una cantidad que no sea la de la placa: la placa sigue arriba y la respuesta de la caja fuerte, debajo.
8. En un PC, la rueda del ratón y las flechas, Re Pág/Av Pág, Inicio y Fin desplazan el panel.

## Pendiente (necesita a Alex)

- Probarlo en el celular de referencia y en un iPhone: que el arrastre sobre el panel desplace el texto con suavidad y que la barrita ámbar se vea.
- `coop-presupuesto` falla también en `main`: revisarlo en la tarea del cooperativo, no en este PR.
