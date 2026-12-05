/**
 * Aritmética monetária exata.
 *
 * Todo valor em dinheiro é um inteiro em centavos (Number). Fatores decimais
 * (horas, alíquotas, coeficientes) são frações exatas de BigInt, e o
 * arredondamento acontece uma única vez, no fim de cada rubrica. Assim não há
 * erro de ponto flutuante (ex.: 0,1 + 0,2).
 */

const DECIMAL_RE = /^-?\d+(?:\.\d+)?$/;

/**
 * Converte texto ou número em fração exata.
 * Aceita "7864.73", "6,5", "7.864,73" e números.
 * @returns {{status: 'ok'|'empty'|'invalid', num: bigint, den: bigint}}
 */
export function parseDecimal(value) {
    if (value === null || value === undefined) return { status: 'empty', num: 0n, den: 1n };

    let text;
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) return { status: 'invalid', num: 0n, den: 1n };
        text = Number.isInteger(value) ? String(value) : value.toFixed(10);
    } else {
        text = String(value).trim();
    }

    if (text === '') return { status: 'empty', num: 0n, den: 1n };

    // Vírgula como separador decimal (formato brasileiro).
    if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
    if (!DECIMAL_RE.test(text)) return { status: 'invalid', num: 0n, den: 1n };

    const negative = text.startsWith('-');
    const [intPart, fracPart = ''] = text.replace('-', '').split('.');
    const den = 10n ** BigInt(fracPart.length);
    let num = BigInt(intPart + fracPart);
    if (negative) num = -num;
    return { status: 'ok', ...simplify(num, den) };
}

/** Fração a partir de um decimal; valores vazios/inválidos viram 0. */
export function frac(value) {
    const { num, den } = parseDecimal(value);
    return { num, den };
}

function gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) [a, b] = [b, a % b];
    return a || 1n;
}

function simplify(num, den) {
    const g = gcd(num, den);
    return { num: num / g, den: den / g };
}

/** Divide num/den arredondando meio para cima (half-up, simétrico). */
export function roundDiv(num, den) {
    num = BigInt(num);
    den = BigInt(den);
    if (den < 0n) { num = -num; den = -den; }
    const negative = num < 0n;
    const abs = negative ? -num : num;
    const q = (abs * 2n + den) / (den * 2n);
    return Number(negative ? -q : q);
}

/** Divide num/den truncando (descarta as casas, em direção a zero). */
export function truncDiv(num, den) {
    num = BigInt(num);
    den = BigInt(den);
    if (den < 0n) { num = -num; den = -den; }
    return Number(num / den);
}

/** Converte para centavos com arredondamento half-up. Vazio/inválido = 0. */
export function toCents(value) {
    const { num, den } = parseDecimal(value);
    return roundDiv(num * 100n, den);
}

/** centavos × fração, arredondado. */
export function mulRound(cents, fraction) {
    return roundDiv(BigInt(cents) * fraction.num, fraction.den);
}

/** centavos × fração, truncado. */
export function mulTrunc(cents, fraction) {
    return truncDiv(BigInt(cents) * fraction.num, fraction.den);
}

/** Percentual ("7.5") como fração (0,075). */
export function percent(value) {
    const { num, den } = parseDecimal(value);
    return simplify(num, den * 100n);
}

function groupThousands(intDigits) {
    return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Formata uma fração em pt-BR com N casas (half-up).
 * formatFraction(5182365n, 100000n, 5) => "51,82365"
 */
export function formatFraction(num, den, places = 2) {
    const scaled = roundDiv(BigInt(num) * 10n ** BigInt(places), den);
    const negative = scaled < 0;
    const digits = String(Math.abs(scaled)).padStart(places + 1, '0');
    const intPart = digits.slice(0, digits.length - places);
    const decPart = digits.slice(digits.length - places);
    const body = places > 0 ? `${groupThousands(intPart)},${decPart}` : groupThousands(intPart);
    return negative ? `-${body}` : body;
}

/** 1058099 => "10.580,99" */
export function formatNumber(cents) {
    return formatFraction(BigInt(cents), 100n, 2);
}

/** 1058099 => "R$ 10.580,99" */
export function formatBRL(cents) {
    const text = formatNumber(Math.abs(cents));
    return cents < 0 ? `-R$ ${text}` : `R$ ${text}`;
}

/** Formata um decimal (fração ou texto) com N casas: 2 => "2,00". */
export function formatDecimal(value, places = 2) {
    const { num, den } = typeof value === 'object' ? value : frac(value);
    return formatFraction(num, den, places);
}
