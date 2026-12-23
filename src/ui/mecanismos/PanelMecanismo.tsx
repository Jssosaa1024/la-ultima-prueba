import type { ComponentChildren, ComponentType } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Mecanismo, Puzzle } from '../../content/esquema';
import { PUZZLES, puzzleDeSala } from '../../content/puzzles';
import { esEstadoValido, evaluar } from '../../game/puzzles';
import { cerrarPanel, franja, panelRecogido, resultadoVisto } from '../../signals/interfaz';
import {
  condiciones,
  etapa,
  maquinaResuelta,
  mecanismo,
  pistas,
  resultado,
} from '../../signals/mecanismo';
import { coop, esperaD, misRoles, propuestaCoop, reparto } from '../../signals/coop';
import { modo, sala, SALAS_CON_SELLO } from '../../signals/partida';
import { enviar } from '../../signals/puente';
import { useRestanteEspera } from '../coop/BarraCoop';
import { aliasDe, textoCuenta, textoEsperaD } from '../coop/textos';
import { anotacionDeEtapa } from '../cuaderno/descubrimientos';
import Dialogo from '../paneles/Dialogo';
import { SeccionPistas } from '../pistas/Pistas';
import AvisoCamara from './marco/AvisoCamara';
import { msRecogido } from './marco/recoger';
import type { PropsPanel } from './marco/tipos';
import { vistaDelPanel } from './marco/vista';
import { PANELES } from './paneles';
import {
  TEXTO_ACCIONAR,
  TEXTO_TERMINADA,
  TEXTO_TRABAJANDO,
  textoEstacionResuelta,
  textoEtapa,
  textoReposo,
  textoResuelta,
} from './textos';
import './mecanismos.css';

/**
 * Panel de mecanismo (T37): el marco común de las cinco máquinas. Se abre al usar un objeto
 * de la máquina en su sala; el objeto 3D solo anima.
 *
 * El marco decide qué etapa se muestra, pone la situación, el botón de accionar y el paso a
 * la etapa siguiente, y le entrega al panel de la sala (`paneles.ts`) los ajustes ya
 * revisados. Los ajustes viajan por el puente: `ajustar` y `accionar`.
 *
 * En franja (correcciones del 25 nov): en horizontal, los controles van en una columna a la
 * derecha y la máquina 3D se ve a la izquierda. «Ver» recoge el panel a una pestaña cuando el
 * jugador quiera. Las pistas se abren en el mismo lugar, con su botón.
 *
 * Correcciones del 5 dic (sesión C): el texto del ejercicio sale completo (si no cabe, la
 * columna se desplaza); al accionar, el panel sigue a la vista mientras la máquina se mueve a
 * la izquierda, y lo que respondió aparece debajo del enunciado cuando termina.
 */
export default function PanelMecanismo() {
  const [ocupado, setOcupado] = useState(false);
  /** El jugador tocó «Ver»: el panel se recoge hasta que toque la pestaña. */
  const [verEscena, setVerEscena] = useState(false);
  /**
   * La máquina se mueve tras accionarla: mientras tanto el panel sigue a la vista, con los
   * controles quietos, y lo que respondió espera a que termine.
   */
  const [trabajando, setTrabajando] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [verPistas, setVerPistas] = useState(false);
  /** Fracción del ancho que tapa la columna (0 en vertical). */
  const [ancho, setAncho] = useState(0);
  const recogido = verEscena;

  // En grupo (T85) solo quien tiene D mueve los controles y propone; nadie mientras se le espera.
  const enGrupo = modo.value === 'cooperativo';
  const espera = esperaD.value;
  const soyD = !enGrupo || (misRoles.value.includes('D') && espera === null);
  const numeroDeSala = SALAS_CON_SELLO.findIndex((s) => s === sala.value) + 1;
  const puzzle = puzzleDeSala(numeroDeSala);

  // Sin máquina en este lugar (la portería), el panel no tiene nada que mostrar.
  useEffect(() => {
    if (!puzzle) cerrarPanel();
  }, [puzzle]);

  // Cada respuesta nueva a un accionar (palanca, polea, manija): la máquina 3D se mueve a la
  // izquierda del panel, que sigue a la vista. El resultado que ya estaba al abrir no cuenta.
  const r = resultado.value;
  const ultimo = useRef(r?.n ?? 0);
  const reloj = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (!r || !puzzle || r.n <= ultimo.current || r.puzzle !== puzzle.id) return;
    ultimo.current = r.n;
    if (puzzle.etapas[r.etapa]?.intento.tipo !== 'accionar') return;
    // «Ver» queda como lo dejó el jugador: si escondió el panel, sigue escondido.
    setVerPistas(false);
    setTrabajando(true);
    setEsperando(true);
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(
      () => setEsperando(false),
      msRecogido(puzzle.mecanismo, r.sello),
    );
  }, [r?.n]);
  useEffect(() => () => window.clearTimeout(reloj.current), []);
  // Termina cuando pasó el tiempo de la animación y el panel de la sala ya no está ocupado.
  useEffect(() => {
    if (trabajando && !esperando && !ocupado) setTrabajando(false);
  }, [trabajando, esperando, ocupado]);

  // El motor encuadra la máquina en lo que la columna deja libre (sesión A).
  useEffect(() => {
    franja.value = { derecha: recogido ? 0 : ancho };
    panelRecogido.value = recogido;
  }, [recogido, ancho]);
  useEffect(
    () => () => {
      franja.value = { derecha: 0 };
      panelRecogido.value = false;
    },
    [],
  );

  if (!puzzle) return null;

  const volver = (): void => setVerEscena(false);
  const enFranja = (
    titulo: string,
    antetitulo: { largo: string; corto: string },
    cuerpo: ComponentChildren,
    acciones?: ComponentChildren,
    botonPistas?: ComponentChildren,
  ) => (
    <Dialogo
      antetitulo={
        <>
          <span class="antetitulo-largo">{antetitulo.largo}</span>
          <span class="antetitulo-corto" aria-hidden="true">
            {antetitulo.corto}
          </span>
        </>
      }
      titulo={titulo}
      cerrarSecundario
      alCerrar={cerrarPanel}
      acciones={acciones}
      franja={{
        recogido,
        alMedir: setAncho,
        cabecera: (
          <>
            {botonPistas}
            <button
              type="button"
              class="boton boton-secundario"
              aria-label="Ver la máquina"
              onClick={() => setVerEscena(true)}
            >
              Ver
            </button>
          </>
        ),
        pestana: (
          <button
            type="button"
            class="boton boton-principal"
            aria-label="Mostrar los controles"
            onClick={volver}
          >
            <span aria-hidden="true">◀ </span>
            Controles
          </button>
        ),
        escena: <AvisoCamara derecha={recogido ? 0 : ancho} />,
      }}
    >
      {cuerpo}
    </Dialogo>
  );

  const vista = vistaDelPanel({
    puzzle,
    etapa: etapa.value,
    estado: mecanismo.value,
    condiciones: condiciones.value,
    resultado: resultado.value,
    visto: resultadoVisto.value,
  });

  // El panel de cada sala recibe los tipos de su mecanismo; aquí se tratan todos igual.
  const Panel = PANELES[puzzle.mecanismo] as ComponentType<PropsPanel<Mecanismo>>;

  if (vista.tipo === 'terminada') {
    // La sala ya tiene sello: la máquina se muestra como quedó, sin dejar cambiar nada (T76).
    // En franja basta el aviso: la máquina se ve en 3D a la izquierda.
    const ultima = puzzle.etapas.length - 1;
    const final = maquinaResuelta.value;
    const datosFinales = puzzle.etapas[ultima];
    const evaluacion = evaluar(puzzle, ultima, final);
    return enFranja(
      puzzle.titulo,
      { largo: `Sala ${puzzle.sala}`, corto: `Sala ${puzzle.sala}` },
      <>
        <p class="mecanismo-resuelta">{TEXTO_TERMINADA}</p>
        {datosFinales && evaluacion && (
          <div class="mecanismo-maquina mecanismo-maquina-quieta">
            <Panel
              {...({
                puzzle,
                etapa: datosFinales,
                numero: ultima,
                estado: final,
                condiciones: evaluacion.condiciones,
                resultado: null,
                bloqueado: true,
                ajustar: () => undefined,
                ocupar: () => undefined,
              } as PropsPanel<Mecanismo>)}
            />
          </div>
        )}
      </>,
    );
  }

  const datos = puzzle.etapas[vista.numero];
  // Los ajustes llegan de un signal sin tipo: solo se dibujan si valen para esta etapa.
  if (!datos || !esEstadoValido(puzzle, vista.numero, vista.estado)) return null;

  const resuelta = vista.tipo === 'resuelta';
  const regla = datos.intento;
  // Sala 2: la etapa siguiente está en otra estación (corrección del 25 de noviembre).
  const porEstaciones = puzzle.mecanismo === 'tanques';
  const volverALaSala = resuelta && (vista.sello || porEstaciones);
  const seguir = (): void => {
    if (vista.tipo !== 'resuelta') return;
    resultadoVisto.value = vista.resultado.n;
    // Con el sello ya no queda etapa que mostrar, y en la sala 2 la siguiente se juega en su
    // propia estación: se vuelve a la sala.
    if (volverALaSala) cerrarPanel();
  };
  const { ofrecidas, vistas } = pistas.value;
  const hayPistas = !resuelta && ofrecidas > 0;
  const hayNueva = vistas < ofrecidas;
  const mostrarPistas = verPistas && hayPistas;

  const props = {
    puzzle,
    etapa: datos,
    numero: vista.numero,
    estado: vista.estado,
    condiciones: vista.condiciones,
    // Mientras la máquina se mueve, lo que respondió espera a que termine. Los tanques no: su
    // corrida arranca con el resultado y la respuesta sale al sonar la campana.
    resultado: trabajando && !porEstaciones ? null : vista.resultado,
    bloqueado: resuelta || !soyD || trabajando,
    ajustar: (estado: unknown) => enviar({ t: 'ajustar', estado }),
    ocupar: setOcupado,
  } as PropsPanel<Mecanismo>;

  const acciones = mostrarPistas ? (
    <button type="button" class="boton boton-secundario" onClick={() => setVerPistas(false)}>
      Volver a la máquina
    </button>
  ) : (
    !ocupado &&
    !trabajando &&
    (resuelta ? (
      <button type="button" class="boton boton-principal" onClick={seguir}>
        {volverALaSala ? 'Volver a la sala' : 'Seguir'}
      </button>
    ) : enGrupo ? (
      <AccionesGrupo soyD={soyD} accionar={regla.tipo === 'accionar' ? regla.objeto : null}>
        {regla.tipo === 'accionar' ? TEXTO_ACCIONAR[puzzle.mecanismo] : 'Proponer al grupo'}
      </AccionesGrupo>
    ) : (
      regla.tipo === 'accionar' && (
        <button
          type="button"
          class="boton boton-principal"
          onClick={() => enviar({ t: 'accionar', objeto: regla.objeto })}
        >
          {TEXTO_ACCIONAR[puzzle.mecanismo]}
        </button>
      )
    ))
  );

  // Con una pista nueva, el botón la abre de una vez y la muestra en el panel (como el aviso de
  // la sesión B); si no, muestra las ya abiertas. Va arriba, junto a «Ver»: siempre a la vista.
  const botonPistas = hayPistas && !mostrarPistas && (
    <button
      type="button"
      class={`boton ${hayNueva ? 'boton-principal' : 'boton-secundario'}`}
      aria-label={hayNueva ? 'Pista nueva' : 'Pistas'}
      onClick={() => {
        if (hayNueva) enviar({ t: 'ver_pista' });
        setVerPistas(true);
      }}
    >
      Pista
    </button>
  );

  return enFranja(
    puzzle.titulo,
    {
      largo: textoEtapa(puzzle.sala, vista.numero, puzzle.etapas.length),
      corto: `Sala ${puzzle.sala} · ${vista.numero + 1}/${puzzle.etapas.length}`,
    },
    <>
      {mostrarPistas && <PistasEnPanel />}
      {/* La máquina sigue montada con las pistas abiertas: la corrida de los tanques sigue. */}
      <div class={`mecanismo-contenido${mostrarPistas ? ' mecanismo-oculto' : ''}`}>
        {/* El enunciado, completo y siempre a la vista: lo que responda la máquina va debajo. */}
        <p class="mecanismo-situacion">{datos.situacion}</p>
        {/* Los tanques dicen en su reloj cuánto va de la corrida. */}
        {trabajando && !porEstaciones && (
          <p class="mecanismo-nota mecanismo-nota-trabajando" role="status">
            {TEXTO_TRABAJANDO}
          </p>
        )}
        {enGrupo && !resuelta && <EstadoGrupo soyD={soyD} />}
        {/* Al resolver, la máquina ya se ve en 3D y en la franja su panel se esconde. Los
            tanques no (correcciones del 23 dic, sesión C): el intento que acierta también se
            corre, y la columna quedaba solo con el enunciado, sin perilla, sin gráfica y sin
            lo que pasó. */}
        <div
          class={`mecanismo-maquina${resuelta && !porEstaciones ? ' mecanismo-maquina-quieta' : ''}`}
        >
          <Panel {...props} />
        </div>
        {!enGrupo && !resuelta && regla.tipo === 'reposo' && (
          <p class="mecanismo-nota">{textoReposo(regla.segundos)}</p>
        )}
        {resuelta && !ocupado && !trabajando && (
          <>
            <p class="mecanismo-resuelta" role="status">
              {porEstaciones && !vista.sello
                ? textoEstacionResuelta(vista.numero)
                : textoResuelta(vista.sello, puzzle.sala, PUZZLES.length)}
            </p>
            <Anotacion puzzle={puzzle} etapa={vista.numero} sello={vista.sello} />
          </>
        )}
      </div>
    </>,
    acciones,
    botonPistas,
  );
}

/**
 * Las pistas dentro del panel de la máquina. Al abrirlas, el panel vuelve arriba: después de
 * tocar los controles podía quedar desplazado y la pista abierta, fuera de la vista.
 */
function PistasEnPanel() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const cuerpo = ref.current?.closest('.dialogo-cuerpo');
    if (cuerpo) cuerpo.scrollTop = 0;
  }, []);
  return (
    <div ref={ref} class="mecanismo-pistas">
      <SeccionPistas />
    </div>
  );
}

/**
 * Botones de la máquina en grupo (T85): quien tiene D propone (con la palanca, si la máquina
 * la tiene); los demás aceptan o rechazan la propuesta abierta.
 */
function AccionesGrupo({
  soyD,
  accionar,
  children,
}: {
  soyD: boolean;
  accionar: string | null;
  children: string;
}) {
  const propuesta = propuestaCoop.value;
  const yo = coop.value.jugadores.find((j) => j.yo)?.jugador ?? '';
  if (esperaD.value) return null;
  if (soyD) {
    return (
      <button
        type="button"
        class="boton boton-principal"
        onClick={() =>
          enviar(accionar === null ? { t: 'proponer' } : { t: 'accionar', objeto: accionar })
        }
      >
        {children}
      </button>
    );
  }
  if (!propuesta || propuesta.aceptan.includes(yo)) return null;
  return (
    <>
      <button
        type="button"
        class="boton boton-principal"
        onClick={() => enviar({ t: 'confirmar', acepta: true })}
      >
        Aceptar
      </button>
      <button
        type="button"
        class="boton boton-secundario"
        onClick={() => enviar({ t: 'confirmar', acepta: false })}
      >
        Rechazar
      </button>
    </>
  );
}

/** Quién acciona la máquina, qué se propuso y quién falta por aceptar (T85, T89). */
function EstadoGrupo({ soyD }: { soyD: boolean }) {
  const jugadores = coop.value.jugadores;
  const espera = esperaD.value;
  const restante = useRestanteEspera(espera);
  const propuesta = propuestaCoop.value;
  const yo = jugadores.find((j) => j.yo)?.jugador ?? '';
  let texto: string;
  if (espera) {
    texto = `${textoEsperaD(aliasDe(jugadores, espera.jugador), restante)} Mientras tanto nadie acciona la máquina.`;
  } else if (propuesta) {
    const quien = aliasDe(jugadores, propuesta.por);
    const inicio =
      quien === 'tú'
        ? 'Propusiste estos ajustes.'
        : `${quien} propone estos ajustes.${propuesta.aceptan.includes(yo) ? ' Ya aceptaste.' : ''}`;
    texto = `${inicio} ${textoCuenta(propuesta.aceptan, jugadores)} La máquina responde cuando todos acepten.`;
  } else if (soyD) {
    texto =
      'Tienes el encargo D: prueba los ajustes y propónselos al grupo. La máquina responde cuando todos acepten.';
  } else {
    const d = reparto.value?.D;
    const quien = d ? aliasDe(jugadores, d) : 'Quien tiene el encargo D';
    texto = `${quien} tiene el encargo D: prueba los ajustes y los propone. Cuando lo haga, aquí podrás aceptarlos o rechazarlos.`;
  }
  return (
    <p class="coop-propuesta" role="status">
      {texto}
    </p>
  );
}

/**
 * Lo que el cuaderno anota al resolver una etapa (T38): lo que pasó y, solo con el sello, el
 * nombre de lo descubierto. El concepto nunca se nombra antes de resolver.
 */
function Anotacion({ puzzle, etapa, sello }: { puzzle: Puzzle; etapa: number; sello: boolean }) {
  const anotacion = anotacionDeEtapa(puzzle, etapa, sello);
  if (!anotacion) return null;
  return (
    <div class="anotacion">
      <p class="anotacion-titulo">Tu cuaderno anotó</p>
      {anotacion.concepto && (
        <p class="anotacion-concepto">
          Lo que acabas de descubrir se llama: {anotacion.concepto.nombre}
        </p>
      )}
      <p class="anotacion-detalle">
        <span class="anotacion-paso">{anotacion.paso}</span>
        {anotacion.concepto && <span class="anotacion-paso"> {anotacion.concepto.texto}</span>}
      </p>
    </div>
  );
}
