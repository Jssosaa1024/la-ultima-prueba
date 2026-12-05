import { useEffect, useState } from 'preact/hooks';
import { camaraGirada, encuadre, volverAlEncuadre } from '../../../signals/motor';
import { TEXTO_ARRASTRA_CAMARA, TEXTO_VOLVER_ENCUADRE } from '../textos';
import { avisoCamaraVisto, marcarAvisoCamara } from './aviso-camara';

/** Lo que dura el aviso a la vista si el jugador no arrastra antes. */
const MS_AVISO = 8000;

/**
 * Sobre la escena, a la izquierda del panel en franja (correcciones del 5 dic, sesión C): la
 * primera vez que la máquina queda encuadrada, «Arrastra para girar la cámara»; con la cámara
 * girada, un botón para volver al encuadre (la cámara libre es de la sesión A). Ninguno tapa el
 * arrastre: solo el botón recibe toques.
 */
export default function AvisoCamara({ derecha }: { derecha: number }) {
  const girada = camaraGirada.value;
  const encuadrada = encuadre.value === 'encuadrada';
  const [aviso, setAviso] = useState(false);

  useEffect(() => {
    if (!encuadrada || camaraGirada.peek() || avisoCamaraVisto()) return;
    marcarAvisoCamara();
    setAviso(true);
    const reloj = window.setTimeout(() => setAviso(false), MS_AVISO);
    return () => {
      window.clearTimeout(reloj);
      setAviso(false);
    };
  }, [encuadrada]);
  // En cuanto arrastra, ya aprendió: el aviso se va.
  useEffect(() => {
    if (girada) setAviso(false);
  }, [girada]);

  if (!aviso && !girada) return null;
  return (
    <div class="camara-escena" style={{ right: `${Math.round(derecha * 1000) / 10}%` }}>
      {aviso && (
        <p class="camara-aviso" role="status">
          {TEXTO_ARRASTRA_CAMARA}
        </p>
      )}
      {girada && (
        <button
          type="button"
          class="boton boton-principal camara-volver"
          onClick={volverAlEncuadre}
        >
          {TEXTO_VOLVER_ENCUADRE}
        </button>
      )}
    </div>
  );
}
