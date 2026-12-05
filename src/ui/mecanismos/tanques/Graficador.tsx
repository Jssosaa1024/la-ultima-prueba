import type { EstadoDe, EtapaDe } from '../../../content/esquema';
import { trazo, type Punto } from './corrida';
import { ALTO, ANCHO, disenoGraficador } from './diseno-graficador';

type Etapa = EtapaDe<'tanques'>;
type Estado = EstadoDe<'tanques'>;

interface Props {
  etapa: Etapa;
  /** La corrida que se está dibujando y hasta qué segundo va; `null` si no hay ninguna. */
  corrida: { estado: Estado; hastaS: number } | null;
  /** La corrida anterior completa: queda dibujada, más tenue, hasta la siguiente. */
  anterior: Estado | null;
  /** Marcas de la hoja de ayer (tanque B), si el jugador la tiene. */
  ayer: readonly { t: number; nivel: number }[] | null;
}

const CLASE_TEXTO = {
  numero: 'graficador-numero',
  rotulo: 'graficador-rotulo',
  meta: 'graficador-rotulo graficador-rotulo-meta',
} as const;

/**
 * El graficador de tinta (T52): altura de cada tanque contra el tiempo. A es verde y de
 * trazo continuo; B, morado y de trazo cortado, para que el color no sea el único dato. Un
 * tanque tapado no se dibuja. Dónde va cada texto lo decide `diseno-graficador.ts`, para que
 * ninguno se cruce con otro ni se salga del dibujo (correcciones del 5 dic).
 */
export default function Graficador({ etapa, corrida, anterior, ayer }: Props) {
  const alto = etapa.controles.altura_cm;
  const { campana_s: campana, objetivo } = etapa.exito;
  const d = disenoGraficador({
    alto,
    campana,
    linea: objetivo.tipo === 'linea' ? objetivo.nivel : null,
    ayer: ayer ?? [],
  });
  const { x, y, papel } = d;
  const linea = (puntos: readonly Punto[]): string =>
    puntos.map(([s, cm]) => `${x(s).toFixed(1)},${y(cm).toFixed(1)}`).join(' ');

  /** Los trazos de una corrida: A siempre; B solo si existe y se ve. */
  const trazos = (estado: Estado, hastaS: number, clase: string) => (
    <g class={clase}>
      <polyline class="trazo trazo-a" points={linea(trazo(estado.a, hastaS, alto))} />
      {estado.b?.visible && (
        <polyline class="trazo trazo-b" points={linea(trazo(estado.b, hastaS, alto))} />
      )}
    </g>
  );

  return (
    <svg
      class="graficador"
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      role="img"
      aria-label="Graficador: altura de cada tanque, en centímetros, contra el tiempo, en segundos"
    >
      <rect
        class="graficador-papel"
        x={papel.izq}
        y={papel.arriba}
        width={papel.der - papel.izq}
        height={papel.abajo - papel.arriba}
      />
      {d.alturas.map((cm) => (
        <line
          key={`h${cm}`}
          class="graficador-guia"
          x1={papel.izq}
          x2={papel.der}
          y1={y(cm)}
          y2={y(cm)}
        />
      ))}
      {d.segundos.map((s) => (
        <line
          key={`s${s}`}
          class="graficador-guia"
          x1={x(s)}
          x2={x(s)}
          y1={papel.arriba}
          y2={papel.abajo}
        />
      ))}

      {/* La campana: el segundo en que se revisan los niveles. */}
      <line
        class="graficador-campana"
        x1={x(campana)}
        x2={x(campana)}
        y1={papel.arriba}
        y2={papel.abajo}
      />
      {objetivo.tipo === 'linea' && (
        <line
          class="graficador-meta"
          x1={papel.izq}
          x2={papel.der}
          y1={y(objetivo.nivel)}
          y2={y(objetivo.nivel)}
        />
      )}

      {anterior && trazos(anterior, campana, 'trazos-anteriores')}
      {corrida && trazos(corrida.estado, corrida.hastaS, 'trazos-actuales')}

      {ayer?.map((m) => (
        <rect
          key={`ayer${m.t}`}
          class="marca-ayer"
          x={x(m.t) - 4}
          y={y(m.nivel) - 4}
          width={8}
          height={8}
        />
      ))}

      {/* Los textos van al final: encima de las líneas y los trazos. */}
      {d.textos.map((t) => (
        <text key={t.clave} class={CLASE_TEXTO[t.tipo]} x={t.x} y={t.y} text-anchor={t.ancla}>
          {t.texto}
        </text>
      ))}
    </svg>
  );
}
