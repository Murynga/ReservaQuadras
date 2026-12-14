import {
  ANTECEDENCIA_MAXIMA_RESERVA_DIAS,
  FUSO_HORARIO_RESERVA,
} from '../config/reserva.js';

/**
 * @param {unknown} valor
 */
function partesDataCivil(valor) {
  const data = valor instanceof Date ? valor.toISOString().slice(0, 10) : valor;
  if (typeof data !== 'string') return null;

  const correspondencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!correspondencia) return null;

  const [ano, mes, dia] = correspondencia.slice(1).map(Number);
  const dataUtc = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    dataUtc.getUTCFullYear() !== ano ||
    dataUtc.getUTCMonth() !== mes - 1 ||
    dataUtc.getUTCDate() !== dia
  ) {
    return null;
  }

  return { ano, mes, dia, texto: data };
}

/** @param {unknown} hora */
export function minutosDesdeMeiaNoite(hora) {
  if (typeof hora !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) {
    return null;
  }

  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

/** @param {unknown} data */
export function diaDaSemana(data) {
  const partes = partesDataCivil(data);
  if (!partes) return null;
  return new Date(Date.UTC(partes.ano, partes.mes - 1, partes.dia)).getUTCDay();
}

/**
 * @param {unknown} data
 * @param {number} quantidade
 */
export function adicionarDiasCivis(data, quantidade) {
  const partes = partesDataCivil(data);
  if (!partes || !Number.isSafeInteger(quantidade)) return null;

  const resultado = new Date(Date.UTC(partes.ano, partes.mes - 1, partes.dia));
  resultado.setUTCDate(resultado.getUTCDate() + quantidade);
  return resultado.toISOString().slice(0, 10);
}

export function agoraEmSaoPaulo() {
  const instante = new Date();
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_HORARIO_RESERVA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante);
  const valores = Object.fromEntries(
    partes.map(({ type, value }) => [type, value]),
  );

  return {
    data: `${valores.year}-${valores.month}-${valores.day}`,
    minutosDesdeMeiaNoite: Number(valores.hour) * 60 + Number(valores.minute),
    segundos: Number(valores.second),
    milissegundos: instante.getMilliseconds(),
  };
}

/**
 * @param {unknown} data
 * @param {unknown} hora
 * @param {{data: string, minutosDesdeMeiaNoite: number, segundos: number, milissegundos: number}} [agora]
 */
export function inicioReservaJaPassou(data, hora, agora = agoraEmSaoPaulo()) {
  const dataReserva = partesDataCivil(data);
  const minutosReserva = minutosDesdeMeiaNoite(hora);
  if (!dataReserva || minutosReserva === null) return false;
  if (dataReserva.texto < agora.data) return true;
  if (dataReserva.texto > agora.data) return false;

  const instanteReserva =
    minutosReserva * 60_000;
  const instanteAtual =
    agora.minutosDesdeMeiaNoite * 60_000 +
    agora.segundos * 1_000 +
    agora.milissegundos;
  return instanteReserva < instanteAtual;
}

/**
 * @param {unknown} data
 * @param {{data: string, minutosDesdeMeiaNoite: number, segundos: number, milissegundos: number}} [agora]
 * @param {number} [dias]
 */
export function dataUltrapassaAntecedencia(
  data,
  agora = agoraEmSaoPaulo(),
  dias = ANTECEDENCIA_MAXIMA_RESERVA_DIAS,
) {
  const partes = partesDataCivil(data);
  if (!partes) return true;

  const limite = adicionarDiasCivis(agora.data, dias);
  if (limite === null) return true;
  return partes.texto > limite;
}
