# La gráfica de la sala 2 · sesión C (23 de diciembre)

Alex vio que, después del PR #205, en la sala 2 (los tanques) seguía sin poderse ver la gráfica en el segundo intento: en el PC (app de Windows, ventana alta) y en el celular, el panel quedaba solo con el enunciado, sin perilla, sin «Ver la gráfica» y sin «Bajar la palanca», aunque sobraba espacio. Rama y PR: `correcciones-c-grafica-sala2`.

## Resultado

| Caso | Antes | Ahora |
| --- | --- | --- |
| El intento que resuelve la estación (en el reporte, «el segundo intento») | Durante toda la corrida, y después, la columna solo tenía el enunciado: sin perilla, sin «Ver la gráfica», sin reloj y sin «Lo que pasó». En todos los tamaños | Mientras corre se ven el reloj, la perilla (quieta) y «Ver la gráfica», y la gráfica se abre y se ve dibujar. Al sonar la campana salen «Lo que pasó», «La estación N quedó resuelta», lo que anotó el cuaderno y «Volver a la sala»; la gráfica se puede abrir otra vez |
| Salir del panel y volver a entrar entre intentos (740×360) | La columna abría arriba y el botón pegado abajo tapaba la perilla: del «−» y el «+» solo se veía el borde | La columna baja hasta la perilla, sin sacar por arriba el principio de «Lo que pasó» |
| Intentos que fallan, con la gráfica abierta o cerrada | Ya funcionaban (PR #205) | Igual; ahora la prueba los recorre en las tres ventanas |

## Cómo se reprodujo

Como un estudiante, con la partida normal (partida guardada en la sala 2 → «Jugar» → «Continuar partida» → caminar hasta el tablero y usarlo), con Chromium de Playwright contra `astro dev`, en 740×360 (celular), 1280×720 y 1200×960 (ventana alta, columna como en las capturas). Se probó cada intento con la gráfica cerrada y abierta, y saliendo del panel y volviendo a entrar entre intentos.

- Los intentos que **fallan** se veían bien en los tres tamaños: perilla, «Ver la gráfica» y «Bajar la palanca» estaban después de cada campana. Por eso las pruebas del PR #205 pasaban.
- La pista salió al poner la perilla en el caudal que **resuelve** (3 cm/s en la estación 1): al bajar la palanca, la columna se quedó solo con el enunciado, igual que en las capturas de Alex, en 740×360 y en 1200×960. Para un estudiante es «el segundo intento», porque casi nadie acierta en el primero; pasa también si acierta en el primero o en el quinto.

Capturas de antes (`docs/capturas/grafica-sala2-c/antes/`):

- `1200x960-acierto-corriendo.png` y `740x360-acierto-corriendo.png`: la corrida del intento que resuelve, con la columna vacía debajo del enunciado.
- `740x360-volver-a-entrar.png`: después de salir y volver a entrar, el botón pegado tapa la perilla.

## La causa

**1. El marco escondía la máquina al resolver** (`PanelMecanismo.tsx`). Cuando una etapa queda resuelta, el marco le pone a la máquina la clase `mecanismo-maquina-quieta`, que en la franja es `display: none` (`mecanismos.css`): en las otras salas la máquina ya se ve en 3D y el panel solo muestra «resuelta» y el cuaderno. En la sala 2 eso no sirve, porque el controlador responde de una vez al bajar la palanca: la etapa queda resuelta **antes** de que empiece la corrida, que dura 8 a 12 segundos. Con la clase puesta se escondía todo el panel de los tanques, con la perilla, el reloj, la gráfica, su botón y «Lo que pasó»; y como el panel de los tanques sigue «ocupado» mientras corre, el marco tampoco ponía sus botones ni el aviso de resuelta. Quedaba solo el enunciado, que va fuera de la máquina. No era el estado de `verGrafica`, ni el montaje del panel, ni las reglas de `tanques.css`.

**2. Al volver a entrar, nadie bajaba la columna** (`tanques/Panel.tsx`). El PR #205 desplaza la columna al sonar la campana y al cerrar la gráfica, pero no al abrir el panel. Al volver a entrar con «Lo que pasó» de la corrida anterior, la columna abría arriba y, en 740×360, la perilla quedaba debajo del botón pegado.

## El arreglo

- `PanelMecanismo.tsx`: en la sala 2 la máquina no lleva `mecanismo-maquina-quieta` al resolverse. El resto de salas sigue igual. Al resolver, la perilla queda bloqueada (como siempre que la etapa está resuelta).
- `tanques/Panel.tsx`: al abrir el panel con un resultado anterior, la columna baja hasta la perilla y el botón, sin sacar por arriba el principio de «Lo que pasó» (la misma función que ya usaban la campana y «Volver a la perilla»).

Capturas de después (`docs/capturas/grafica-sala2-c/despues/`): el mismo intento corriendo en 740×360 y 1200×960, con la gráfica abierta, y al terminar.

En 740×360, con la estación resuelta, «La estación N quedó resuelta» queda debajo de la perilla y hay que desplazar un poco para leerla completa; «Volver a la sala» está siempre a la vista en el pie.

## La prueba

`tests/e2e/tanques-grafica.spec.ts` ahora recorre las tres estaciones en dos ventanas por proyecto: en el celular, 740×360 y 1200×960; en el escritorio, 1280×720 y 1200×960 (12 pruebas). En cada una, como un estudiante:

1. Al abrir: la gráfica cerrada, la perilla y «Ver la gráfica» a la vista.
2. Intento 1, falla (perilla en 0), con la gráfica cerrada: mientras corre se ven la perilla y el botón; la gráfica se abre y se cierra. Al sonar la campana, lo que pasó arriba y debajo la perilla y el botón.
3. Intento 2, falla (1 cm/s), con la gráfica abierta: se ve dibujar y sigue abierta al terminar. Al cerrarla, la respuesta, la perilla y el botón.
4. Salir del panel con «Cerrar» y volver a entrar caminando al tablero: lo que pasó, la perilla, «Ver la gráfica» y «Bajar la palanca» a la vista.
5. Intento 3, el que resuelve (el caudal sale del campo `solucion` del puzzle): mientras corre se ven la perilla y «Ver la gráfica», y la gráfica se abre. Al resolverse sigue abierta; al cerrarla, lo que pasó, la perilla (bloqueada) y el botón; se abre otra vez y «Volver a la sala» está a la vista.

«A la vista» quiere decir que el botón está entero dentro de la columna y que un toque en su centro le llega a él, no al botón pegado ni al pie.

Con el código de antes, la prueba falla en los dos puntos: en 740×360 en el paso 4 («+» tapado) y en 1200×960 en el paso 5 (no existe «Ver la gráfica»).

## Resultado de las pruebas

En este equipo, con el candado C, un solo navegador y prioridad baja:

- Formato (Prettier), lint (ESLint) y tipos: en verde.
- Unidades (Vitest): 117 archivos, 1376 pruebas, todas pasan.
- e2e completa (celular y escritorio): 361 pasaron y 7 fallaron en la primera corrida (2,6 h).
  - 4 eran de la prueba nueva en la estación 3. La prueba esperaba «La estación 3 quedó resuelta», pero en la última estación el juego dice «Las tres estaciones quedaron resueltas» (se gana el sello). Se corrigió el texto que espera la prueba, no el juego.
  - 2 eran de cooperativo (`coop-pasillo` y `coop-barra-pequena`) y se pasaron del tiempo límite con el equipo muy cargado. La del pasillo tardó 40 minutos y el reloj del juego terminó en «Tiempo cumplido».
  - 1 era el tráiler de la portada en celular: el video seguía sin pausa justo al cerrar el diálogo.
- Repetición de lo que falló:
  - `tanques-grafica` dio 24 de 24, contando la ventana alta, el volver a entrar y los tres intentos.
  - `coop-pasillo` y `coop-barra-pequena` pasaron.
  - El tráiler volvió a fallar una vez. Después pasó 3 de 3 en `main` sin estos cambios, 5 de 5 en esta rama, y `portada.spec.ts` completo, dos veces seguidas, dio 24 de 24. Es una falla intermitente cuando el equipo está ocupado y no tiene que ver con la sala 2: no se tocó ni se desactivó.

## Qué necesita Alex

- Probarlo en la vista previa en el celular y en la app de Windows con la ventana alta: en cada estación, fallar una vez, salir y volver a entrar, y después poner la perilla en el caudal correcto. Mientras corre deben verse la perilla y «Ver la gráfica».
- Si la app de Windows es el juego instalado (PWA), puede tener guardada una versión vieja: cerrarla y abrirla otra vez después de que se publique.
