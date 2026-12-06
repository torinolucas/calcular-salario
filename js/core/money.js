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

/**
 * Converte o texto digitado ("7.864,73", "7864,73", "7864.73") para a forma
 * canônica usada no cálculo e na URL ("7864.73"). Vazio vira ''. Texto
 * inválido é devolvido como veio, para o cálculo avisar o usuário.
 */
export function normalizarDecimal(value) {
    let texto = value === null || value === undefined ? '' : String(value).trim();
    // "4.000" ou "1.250.000" sem vírgula: ponto é separador de milhar (pt-BR).
    if (/^\d{1,3}(\.\d{3})+$/.test(texto)) texto = texto.replace(/\./g, '');
    const p = parseDecimal(texto);
    if (p.status === 'empty') return '';
    if (p.status === 'invalid') return texto;
    if (texto.includes(',')) texto = texto.replace(/\./g, '').replace(',', '.');
    return texto.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

/** Formata um valor digitado como moeda pt-BR sem símbolo: "4000" → "4.000,00". */
export function formatarEntradaMoeda(value) {
    const normal = normalizarDecimal(value);
    const p = parseDecimal(normal);
    if (p.status !== 'ok') return p.status === 'empty' ? '' : String(value);
    return formatNumber(toCents(normal));
}

/** Limite da máscara: 11 dígitos = até R$ 999.999.999,99. */
const MAX_DIGITOS_MOEDA = 11;

/**
 * Máscara de moeda ao digitar (estilo caixa eletrônico): só dígitos contam e
 * os dois últimos são os centavos. "12345" → "123,45", "7.864,73" → "7.864,73".
 * Sem dígitos → "".
 */
export function mascararMoeda(texto) {
    const digitos = String(texto ?? '').replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITOS_MOEDA);
    if (!digitos) return String(texto ?? '').replace(/\D/g, '') ? '0,00' : '';
    return formatNumber(Number(digitos));
}

/** Remove zeros finais da parte decimal: "30,00" → "30", "27,50" → "27,5". */
export function semZerosFinais(texto) {
    return String(texto).replace(/,(\d*?)0+$/, ',$1').replace(/,$/, '');
}
