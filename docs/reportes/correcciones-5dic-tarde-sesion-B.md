# Correcciones del 5 dic (tarde) · Sesión B: el ejercicio 3 del gimnasio

Los estudiantes no entendían la etapa 3 del gimnasio (marcador, polea y gancho). La matemática
no cambia: las sombras son semejantes, a 45° la sombra mide lo mismo que la altura y el marcador
está a 8 m. Cambia cómo se ve y cómo se cuenta.

## Qué estaba mal

Capturas de antes: `docs/capturas/correcciones-5dic-tarde-B/antes/`.

- La cinta métrica estaba a 3 m del marcador (x = 6,5) y la sombra del marcador caía junto a la
  pared, fuera de la cinta. La ficha decía que la cinta empezaba «justo debajo del marcador», y
  no era así.
- El gancho era un punto amarillo de 10 cm que subía por una cuerda delgada: desde el encuadre
  casi no se veía, y la cinta quedaba fuera del cuadro.
- El control decía «Cuerda de la polea» (y en la franja ni siquiera se veía la etiqueta: una
  regla de la etiquetadora la escondía) y el botón, «Soltar la polea». La respuesta hablaba de
  «soltar cuerda» y de un contrapeso que no existe.

## Qué cambió

1. **Una sola línea debajo del marcador.** El marcador (con su sello dorado colgado a 8 m), el
   riel vertical del gancho y el 0 de la cinta quedan en la misma vertical de la pared este
   (z = −3,5). La cinta mide 9 m y va hacia el sur; la sombra del marcador cae a su lado, sin
   taparla. Los metros de la cinta (0 a 9) van pintados en el zócalo, encima de ella.
2. **El cero está marcado.** Un cartel en la pared, junto al pie del riel: «0 m · DEBAJO DEL
   MARCADOR», con una flecha hacia el riel.
3. **El encuadre de la etapa 3 lo muestra todo**, de frente desde el oeste: el marcador arriba,
   el riel entero y la cinta con la sombra. El riel y la cinta son los dos catetos del triángulo
   de la sombra.
4. **El gancho se ve.** Es más grande (2,5 veces) y su bloque amarillo queda a la altura
   elegida, frente a las marcas del riel. Al ganar, queda sobre el sello.
5. **El control dice lo que pasa:** «Altura del gancho: 3 m» y el botón «Subir el gancho».
6. **La respuesta lo dice claro:** «El gancho subió hasta 5 m. El marcador está más arriba.»,
   «El gancho subió hasta 9 m. El marcador está más abajo: el gancho pasó de largo.» o «El
   gancho subió hasta 8 m y enganchó el sello del marcador.»
7. **Si la sombra se sale de la cinta** (27° y 37°), el panel lo dice: «Marcador: su sombra mide
   16 m y pasa del final de la cinta, que llega a 9 m.»
8. **Textos revisados para que cuenten lo mismo:** situación, «ajá», pistas 1 y 2, pistas de C
   y D en el cooperativo, resumen del final, ficha de la cinta y `docs/salas-y-puzzles.md`. El
   texto del cuaderno se queda igual (con el «ajá» nuevo ya no hacía falta repetirlo). Ninguna
   frase con voz grabada cambió (`voz-s3-entrar` y `voz-s3-sello` no hablan del gancho).

## Una decisión que no estaba en el pedido

**El riel tiene números solo hasta 3 m.** Marcas cada medio metro y números 1, 2 y 3 en una
regla oscura a su izquierda; más arriba, el riel sigue liso hasta el marcador. Si el riel
estuviera numerado hasta arriba, bastaría contar las marcas para leer «8» junto al marcador, y
nadie miraría la sombra: el ejercicio dejaría de ser de semejanza. Con números hasta 3 m se
entiende que el riel está graduado en metros y que el gancho arranca en 3 m, pero la altura del
marcador sale de la sombra. Para numerarlo entero basta cambiar `RIEL_NUMERADO_HASTA` en
`src/engine/mecanismos/gimnasio-piezas.ts` (hay una prueba que pide que no llegue al marcador:
habría que cambiarla también).

## Archivos de otras sesiones

- `src/engine/jugador/encuadre.ts` (A): solo la entrada `'s3-gimnasio'` de `VISTAS`, acordado con
  A, que en paralelo cambia `acercar` y el efecto de motor.ts.
- `src/engine/mecanismos/gimnasio-piezas.ts` (A, pulir salas): las guías de la cuerda se
  reemplazan por el riel, el sello y los metros de la cinta; la cinta pasa de 8 a 9 m.
- `src/ui/mecanismos/textos.ts` (C): solo el texto del botón del reflector.
- `src/content/salas.json`: marcador, cinta y polea movidos, `s3-cuerda` quitada (el riel la
  reemplaza en la malla fija) y el cartel nuevo.
- Aviso para C: `.dialogo-fondo-franja .control-etiqueta` en `etiquetadora.css` es global y
  esconde las etiquetas de los controles de todos los paneles en la franja. En el reflector lo
  deshice para el control del gancho; puede estar escondiendo otras.

## Presupuesto

Todo lo nuevo (riel, sello, números de siete segmentos) va unido a la malla fija de la sala:
no suma draw calls. El cartel del cero suma una malla con su lámina.

## Pruebas

- `format:check`, `lint`, 1.369 pruebas de unidad y `check-budget` en verde (candado B, prioridad
  baja). Pruebas nuevas en `tests/unit/reflector.test.ts`: los textos del gancho y de la sombra que
  se sale de la cinta, y que el marcador, el riel, el sello y el 0 de la cinta estén en la misma
  vertical, con el sello a la altura del puzzle y los números del riel por debajo del marcador.
- E2E (con el build, que incluye `astro check` y `check-credits`): 55 en verde y 0 fallas en
  celular y escritorio, en reflector, capturas-franja, encuadre-etapa, salas, arte-cc0,
  grabaciones, partida-completa y camara-libre. Los 7 omitidos son los que solo corren en celular.
  `reflector.spec.ts` ahora revisa que la etiqueta «Altura del gancho» se vea entera, el botón
  «Subir el gancho», las dos respuestas nuevas y la sombra que se sale de la cinta a 27°.
- `encuadre-etapa.spec.ts` (de A, fusionado en #202): solo cambia el nombre del control de la
  etapa 3, acordado con A.
- Capturas de después: `docs/capturas/correcciones-5dic-tarde-B/despues/`, en 740×360 y 1280×720:
  al abrir, subiendo a 5 m, la respuesta, a 45° con 8 m y con el sello.

## Cómo probarlo en el celular

1. Abre la vista previa en el celular, en horizontal:
   `https://correcciones-5dic-tarde-gancho.la-ultima-prueba-duz.pages.dev/jugar`.
2. Llega al gimnasio y resuelve las etapas 1 y 2 (o usa una partida que ya esté en la etapa 3).
3. Al abrir la etapa 3 la cámara mira la pared del marcador de frente: arriba el marcador con el
   sello dorado, el riel del gancho debajo (números 1, 2 y 3 abajo), el cartel «0 m · debajo del
   marcador» y la cinta del piso con sus metros del 0 al 9.
4. Elige 53° y pon «Altura del gancho: 5 m». Toca «Subir el gancho»: el gancho amarillo sube por el
   riel y el panel dice «El gancho subió hasta 5 m. El marcador está más arriba.»
5. Elige 45°: la sombra llega al 8 de la cinta. Pon 8 m y sube el gancho: queda sobre el sello y se
   gana la sala.
