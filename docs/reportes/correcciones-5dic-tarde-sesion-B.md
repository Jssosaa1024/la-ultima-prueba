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

PENDIENTE

## Cómo probarlo en el celular

PENDIENTE
