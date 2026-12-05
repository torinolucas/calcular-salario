/**
 * Calendário de dias úteis e de descanso (DSR).
 *
 * Descanso = domingos + feriados que não caem em domingo.
 * Sábado conta como dia útil. Inclui Carnaval (segunda e terça) e Corpus
 * Christi, como a versão anterior da calculadora. Feriados estaduais e
 * municipais devem ser ajustados manualmente.
 */

const FERIADOS_FIXOS = [
    [1, 1, 'Confraternização Universal'],
    [4, 21, 'Tiradentes'],
    [5, 1, 'Dia do Trabalho'],
    [9, 7, 'Independência do Brasil'],
    [10, 12, 'Nossa Senhora Aparecida'],
    [11, 2, 'Finados'],
    [11, 15, 'Proclamação da República'],
    [11, 20, 'Dia Nacional de Zumbi e da Consciência Negra'],
    [12, 25, 'Natal'],
];

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). @returns {{mes: number, dia: number}} */
export function pascoa(ano) {
    const a = ano % 19;
    const b = Math.floor(ano / 100);
    const c = ano % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31);
    const dia = ((h + l - 7 * m + 114) % 31) + 1;
    return { mes, dia };
}

function utc(ano, mes, dia) {
    return new Date(Date.UTC(ano, mes - 1, dia));
}

/** Feriados nacionais do ano, ordenados. */
const FERIADOS_MOVEIS = [
    [-48, 'Carnaval (segunda-feira)'],
    [-47, 'Carnaval (terça-feira)'],
    [-2, 'Sexta-feira Santa'],
    [60, 'Corpus Christi'],
];

export function feriadosNacionais(ano) {
    const p = pascoa(ano);
    const moveis = FERIADOS_MOVEIS.map(([offset, nome]) => {
        const d = utc(ano, p.mes, p.dia + offset);
        return { mes: d.getUTCMonth() + 1, dia: d.getUTCDate(), nome };
    });
    const lista = [...FERIADOS_FIXOS.map(([mes, dia, nome]) => ({ mes, dia, nome })), ...moveis];
    return lista.sort((x, y) => x.mes - y.mes || x.dia - y.dia);
}

/**
 * @returns {{diasNoMes: number, diasUteis: number, diasDescanso: number, domingos: number,
 *   feriados: {mes: number, dia: number, nome: string, domingo: boolean}[]}}
 */
export function calcularDias(mes, ano) {
    const diasNoMes = utc(ano, mes + 1, 0).getUTCDate();
    const feriados = feriadosNacionais(ano)
        .filter((f) => f.mes === mes)
        .map((f) => ({ ...f, domingo: utc(ano, mes, f.dia).getUTCDay() === 0 }));

    let domingos = 0;
    for (let d = 1; d <= diasNoMes; d++) {
        if (utc(ano, mes, d).getUTCDay() === 0) domingos++;
    }

    const diasDescanso = domingos + feriados.filter((f) => !f.domingo).length;
    return { diasNoMes, diasUteis: diasNoMes - diasDescanso, diasDescanso, domingos, feriados };
}
