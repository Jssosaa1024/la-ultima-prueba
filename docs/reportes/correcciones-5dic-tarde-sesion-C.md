# Correcciones del 5 de diciembre (tarde) · sesión C

Alex y los estudiantes probaron el juego. A esta sesión le tocaron tres puntos: la gráfica de la sala 2, el simulador de la rectoría y el orden de los rodillos de la cooperativa. Van en un solo PR (`correcciones-c-5dic-tarde`).

## Resultado

| Punto | Antes | Ahora |
| --- | --- | --- |
| 1 · Gráfica de la sala 2 | Después de la primera corrida, «Ver la gráfica» quedaba debajo del pie del panel y ya no se podía tocar | El botón siempre se ve, en las tres etapas y en todos los intentos; la gráfica se abre y se cierra mientras corre, y si estaba abierta sigue abierta en el intento siguiente |
| 2 · Simulador de la rectoría | «Simular 100» y su caja de resultados, al lado de «Ver parejas» | Solo queda «Ver parejas». Ninguna pista, etapa, encargo ni el cuaderno lo mencionan |
| 3 · Rodillos de la cooperativa | No se sabía cuál rodillo era el primero | El panel dice «1.er rodillo» y «2.º rodillo» con el rodillo puesto en cada uno, y la máquina 3D tiene dos ranuras con su número (1 y 2) donde aparece cada rodillo |

## 1 · La gráfica de la sala 2

**La causa.** En la franja (celular en horizontal y escritorio), «Ver la gráfica» iba al final de la columna del panel. Cuando sonaba la campana, «Lo que pasó» aparecía arriba, debajo del enunciado, y empujaba todo hacia abajo: el botón quedaba detrás del pie («Bajar la palanca») o fuera de la columna. Seguía ahí, pero solo se alcanzaba desplazando el panel con el dedo, y nadie lo hacía. Medido en 740×360: la columna visible termina en 304 px y el botón quedaba en 286–330 px (etapa 1 y 2) y en 323–367 px (etapa 3).

- Por eso en las etapas 2 y 3 solo se veía antes del primer intento: después, la respuesta lo empujaba. En la etapa 1, en 740×360, quedaban a la vista 18 de sus 44 px; en un celular con la barra del navegador a la vista la columna es más baja y el botón queda del todo escondido.
- No era un error de estado: la gráfica se podía abrir si se encontraba el botón, y su estado no se perdía entre intentos.

**El arreglo.**

- `tanques.css`: en la franja el botón queda pegado abajo de la columna (`position: sticky`) cuando el contenido no cabe, con el fondo del panel para que el texto que pasa por detrás no se lea a través. Si el panel cabe entero, se ve donde estaba. Lo que llega con el foco o el teclado no queda detrás de él (`scroll-padding-bottom`).
- `Panel.tsx`: con el botón pegado abajo, en 740×360 la perilla quedaba detrás de él después de la campana. Ahora, al sonar la campana, cuando vuelve «Bajar la palanca» y al tocar «Volver a la perilla», la columna se desplaza lo más abajo que puede sin sacar por arriba el principio de «Lo que pasó»: se ven la respuesta, la perilla y el botón. Si el enunciado es largo, sus primeras líneas quedan arriba, a un deslizamiento.

**La prueba** (`tests/e2e/tanques-grafica.spec.ts`, celular en 740×360 y escritorio). En cada una de las tres etapas corre dos intentos seguidos:

1. Al abrir, la gráfica está cerrada y el botón a la vista.
2. Intento 1 con la gráfica cerrada: mientras corre, el botón se ve; la gráfica se abre y se cierra sin parar la corrida. Al sonar la campana, el botón sigue a la vista (era el error) y la gráfica se abre.
3. Intento 2 con la gráfica abierta: se ve dibujar y sigue abierta al terminar. Al cerrarla, la respuesta, la perilla y el botón están a la vista.

Después del primer intento revisa también que la perilla esté a la vista y que el principio de «Lo que pasó» no se salga por arriba.

«A la vista» quiere decir que el botón está entero dentro de la columna y que un toque en su centro le llega a él, no al pie.

## 2 · Sin simulador en la rectoría

- `urna/Panel.tsx`: se quitaron el botón «Simular 100 extracciones» y la caja «Simulador». «Ver parejas» queda solo, a todo el ancho.
- `urna/simulador.ts` pasó a `urna/parejas.ts` y solo conserva `listaDeParejas`; `textoSimulacion` se quitó de `urna/textos.ts`.
- `s5-urna.json`, sin cambiar nada de las reglas:
  - Pista 1: «Usa el simulador. ¿Qué sale más, mismo color o distinto?» → «Si la primera ficha que sale es azul, ¿qué fichas quedan en la urna para la segunda?» (invita a mirar la urna, sin pasos de cálculo).
  - Lo que anota el cuaderno de las etapas 1 y 2 (`aja`) ya no habla del simulador ni de «33 de 100».
  - El encargo B del cooperativo era «La palanca del simulador…». Ahora apunta a la urna: «La mano mecánica saca dos fichas de la urna, una tras otra, sin devolver la primera.»
  - El texto del cuaderno al resolver no lo mencionaba; no cambió.
- `salas.json`: el televisor viejo de la rectoría (`s5-simulador`) queda como ambiente: sin nombre ni «Usar», así nadie toca un «Simulador» que ya no existe. El modelo y su crédito no cambian.
- Las pistas y los encargos no están grabados con voz (`guion.json` no los tiene), así que no se tocó ninguna frase grabada.
- `docs/salas-y-puzzles.md`: la sala 5 ya no describe el simulador.
- Pruebas: se quitaron las de unidad del simulador (el código ya no existe) y se agregó una que revisa que ni las pistas, ni el cuaderno, ni las etapas, ni los encargos mencionen el simulador. En `partida.spec.ts`, el paso «Simular 100» se cambió por comprobar que el botón no está y que «Ver parejas» sí.

## 3 · El orden de los rodillos

**Panel** (`etiquetadora/Panel.tsx` y `etiquetadora.css`). Las ranuras ahora dicen su orden: «1.er rodillo» y «2.º rodillo», con el rodillo puesto o «sin poner». Antes decían «Ranura 1 / Ranura 2» y en la franja no se dibujaban. Ahora se ven también en la franja, debajo de la caja de rodillos. Para que quepan en 740×360 se escondieron en la franja las dos tarjetas de «Etiqueta del combo / Precio en la pizarra»: esos dos precios ya están en el enunciado de cada etapa.

Si se quita el primer rodillo, el otro pasa a ser el 1.º, igual que en la máquina.

**Máquina 3D** (`src/engine/mecanismos/etiquetadora.ts`, con la excepción de dueños de este pedido). Encima de la etiquetadora hay una placa oscura con dos ranuras. Delante de cada una, una plaquita de pie con su número, 1 a la izquierda y 2 a la derecha, hecho con trazos en relieve (sin textura ni letras en una imagen). Cuando el panel pone un rodillo, aparece un rodillo dorado en su ranura, en el mismo orden.

- La placa y los números se unen a la malla fija de la sala: cero draw calls nuevas. Los dos rodillos son dos mallas pequeñas (12 lados) que solo se dibujan cuando hay rodillo puesto.
- Pruebas: `animacion-etiquetadora.test.ts` revisa que la 1 vaya a la izquierda, que la placa se una a lo fijo y que cada rodillo aparezca y desaparezca con los ajustes del panel, solo los de la etiquetadora. La prueba que cuenta las mallas nuevas de la sala pasó de 3 a 5 (los dos rodillos). `etiquetadora.spec.ts` revisa «1.er rodillo» y «2.º rodillo» a la vista, también al quitar el primero.

## Pruebas

- `format:check`, `lint`, `astro check`, todas las pruebas de unidad, `check-credits`, `check-budget` y `check-audio`: en verde, después de rebasar sobre `main` con #203 (sesión B) y #204 (sesión A).
- e2e completa (celular y escritorio, 394 pruebas): 344 pasaron, 32 se saltan solas por proyecto y 18 fallaron en la primera corrida, que tardó 2,8 h con el equipo cargado. Al repetirlas, 9 pasaron. Las otras 9 (5 del cooperativo, la urna de `capturas-5dic` en escritorio, `depuracion`, «El legado» de `efrain` y la partida completa en escritorio) se corrieron en una copia de `main` y pasaron. Después, con el equipo quieto y ya sin otras sesiones, pasaron también en esta rama (9 de 9, 18,7 min). Eran fallas por tiempo, no por el PR. La de la urna se ve en su contexto guardado: la caja fuerte ya había respondido cuando la prueba buscó «La máquina está trabajando».
- Las pruebas nuevas (`tanques-grafica.spec.ts` y `capturas-5dic-tarde.spec.ts`) y las cambiadas (`etiquetadora.spec.ts` y `partida.spec.ts`) pasaron en la corrida completa.
- Ninguna prueba se saltó ni se desactivó. Se quitaron las de unidad del simulador porque su código ya no existe, y se agregó la que vigila que ningún texto lo mencione.

## Capturas

En `docs/capturas/correcciones-5dic-tarde-c/`, `antes/` (main antes de este PR) y `despues/`, cada una en 740×360 y 1280×720 (`tests/e2e/capturas-5dic-tarde.spec.ts`, con `CAPTURAS_DIR`):

- `s2-e1-*`, `s2-e2-*` y `s2-e3-*`: cada estación de los tanques al abrir (`abierto`), en el primer intento mientras corre y al terminar (`intento1-corriendo`, `intento1-terminado`) y en el segundo (`intento2-…`). En `despues/`, el segundo intento va con la gráfica abierta.
- `s5-urna-*`: la urna en la etapa 2.
- `s1-rodillos-*`: la etiquetadora en la etapa 3 con +50 % y −50 %, el panel y la máquina 3D. En `antes/s1-rodillos-740x360.jpg` aún se ve el aviso «Cargando sala…»; la captura de `despues/` espera a que se vaya.

## Cómo probarlo en el celular

Vista previa: `https://correcciones-c-5dic-tarde.la-ultima-prueba-duz.pages.dev/jugar`, con el celular en horizontal. Si la vista previa no abre (el 5 dic las de las ramas daban 404), se prueba en producción después de fusionar: `https://la-ultima-prueba-duz.pages.dev/jugar`.

1. **Sala 2.** Toca el tablero de la estación 1 y «Usar». Sin tocar la perilla, baja la palanca. Mientras corre, «Ver la gráfica» está abajo del panel: tócalo, mira la gráfica y vuelve con «Volver a la perilla». Al sonar la campana, «Lo que pasó» sale arriba y el botón sigue abajo, a la vista.
2. Abre la gráfica y baja la palanca otra vez: la gráfica se dibuja y sigue abierta cuando termina. Repite en las estaciones 2 y 3.
3. **Sala 5.** En la urna solo está «Ver parejas»; ya no hay «Simular 100».
4. **Sala 1.** En la etiquetadora pon dos rodillos: el panel dice cuál es el «1.er rodillo» y cuál el «2.º rodillo». En la máquina, a la izquierda, cada rodillo aparece en la ranura con su número. Quita el primero: el otro pasa a la ranura 1.

## Pendiente (necesita a Alex)

- Probarlo en el celular de referencia y en un iPhone: que el botón pegado abajo de la sala 2 se vea bien al desplazar el panel con el dedo.
- Mirar si los números 1 y 2 de la etiquetadora se leen bien desde donde se encuadra la máquina en un celular real.
- Aviso de la sesión B, no resuelto aquí: la regla `.dialogo-fondo-franja .control-etiqueta` de `etiquetadora.css` (correcciones del 25 nov) es global y en la franja esconde la etiqueta de los controles de todos los paneles. Por ejemplo, los dos dispensadores de la urna salen como «− 2 +» sin decir cuál es el azul y cuál el amarillo. Limitarla a la etiquetadora cambia la altura de los paneles de tanques, urna y carritos en 740×360, así que no la toqué en este PR. B la deshizo solo para el gancho del reflector. Hay que decidir si se corrige para todos.
