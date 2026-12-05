import { parseDecimal } from '../core/money.js';

/** Campos numéricos compartilháveis (nomes mantidos para não quebrar links antigos). */
export const CAMPOS = [
    'salarioBase',
    'bonificacao',
    'he75',
    'he100',
    'heNoturna75',
    'heNoturna100',
    'sobreaviso',
    'diasUteis',
    'diasDescanso',
];

export const CAMPOS_DIAS = ['diasUteis', 'diasDescanso'];

function inteiroEntre(texto, min, max) {
    if (texto === null || !/^\d+$/.test(String(texto).trim())) return null;
    const n = Number(texto);
    return n >= min && n <= max ? n : null;
}

/**
 * Lê a query string.
 * - Campos inválidos são ignorados (listados em `ignorados`).
 * - mesRef/anoRef ausentes ou inválidos usam o mês/ano de `hoje`.
 * - diasUteis/diasDescanso presentes na URL são marcados como manuais
 *   (têm prioridade sobre o calendário).
 */
export function parseParams(search, hoje = new Date()) {
    const params = new URLSearchParams(search);
    const valores = {};
    const ignorados = [];

    for (const campo of CAMPOS) {
        if (!params.has(campo)) continue;
        const bruto = params.get(campo).trim();
        const p = parseDecimal(bruto);
        if (p.status === 'ok' && p.num >= 0n) valores[campo] = bruto.replace(',', '.');
        else if (p.status !== 'empty') ignorados.push(campo);
    }

    const mesUrl = inteiroEntre(params.get('mesRef'), 1, 12);
    const anoUrl = inteiroEntre(params.get('anoRef'), 1900, 2100);
    if (params.has('mesRef') && mesUrl === null) ignorados.push('mesRef');
    if (params.has('anoRef') && anoUrl === null) ignorados.push('anoRef');

    return {
        valores,
        mesRef: mesUrl ?? hoje.getMonth() + 1,
        anoRef: anoUrl ?? hoje.getFullYear(),
        diasManuais: Object.fromEntries(CAMPOS_DIAS.map((c) => [c, c in valores])),
        ignorados,
    };
}

/**
 * Gera a query string a partir do estado do formulário.
 * Dias só entram quando foram editados manualmente; senão o calendário
 * recalcula ao abrir o link.
 */
export function toParams({ valores, mesRef, anoRef, diasManuais = {} }) {
    const params = new URLSearchParams();
    for (const campo of CAMPOS) {
        const v = String(valores[campo] ?? '').trim();
        if (v === '') continue;
        if (CAMPOS_DIAS.includes(campo) && !diasManuais[campo]) continue;
        if (campo === 'bonificacao' && v === '0') continue;
        params.set(campo, v);
    }
    params.set('mesRef', String(mesRef));
    params.set('anoRef', String(anoRef));
    return params.toString();
}
