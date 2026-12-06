import { normalizarDecimal, parseDecimal, toCents } from '../core/money.js';

/** Lista de salários nomeados (ex.: "L13" → 5000), salva no navegador. */
export const CHAVE_SALARIOS = 'calcSalario_salarios';

const MAX_NOME = 40;

/** Lê a lista salva. Dados corrompidos ou ausentes viram lista vazia. */
export function carregarSalarios(storage) {
    try {
        const lista = JSON.parse(storage.getItem(CHAVE_SALARIOS) ?? '[]');
        if (!Array.isArray(lista)) return [];
        return lista.filter((s) => s && typeof s.nome === 'string' && typeof s.valor === 'string' && toCents(s.valor) > 0);
    } catch {
        return [];
    }
}

export function salvarSalarios(storage, lista) {
    try {
        storage.setItem(CHAVE_SALARIOS, JSON.stringify(lista));
        return true;
    } catch {
        return false;
    }
}

const ordenar = (lista) => [...lista].sort((a, b) => toCents(a.valor) - toCents(b.valor) || a.nome.localeCompare(b.nome, 'pt-BR'));

/**
 * Adiciona ou atualiza (mesmo nome, sem diferenciar maiúsculas) um salário.
 * @returns {{lista: object[], erro: string|null, atualizado: boolean}}
 */
export function adicionarSalario(lista, nome, valor) {
    const nomeLimpo = String(nome ?? '').trim().replace(/\s+/g, ' ');
    if (!nomeLimpo) return { lista, erro: 'Informe um nome (ex.: L13).', atualizado: false };
    if (nomeLimpo.length > MAX_NOME) return { lista, erro: `Use até ${MAX_NOME} caracteres no nome.`, atualizado: false };

    const valorNormal = normalizarDecimal(valor);
    const p = parseDecimal(valorNormal);
    if (p.status !== 'ok' || toCents(valorNormal) <= 0) {
        return { lista, erro: 'Informe um valor maior que zero.', atualizado: false };
    }

    const chave = nomeLimpo.toLocaleLowerCase('pt-BR');
    const existe = lista.some((s) => s.nome.toLocaleLowerCase('pt-BR') === chave);
    const semEle = lista.filter((s) => s.nome.toLocaleLowerCase('pt-BR') !== chave);
    return { lista: ordenar([...semEle, { nome: nomeLimpo, valor: valorNormal }]), erro: null, atualizado: existe };
}

export function removerSalario(lista, nome) {
    return lista.filter((s) => s.nome !== nome);
}

/** Salário da lista com o mesmo valor (em centavos) do texto informado, ou null. */
export function encontrarPorValor(lista, valor) {
    const centavos = toCents(normalizarDecimal(valor));
    if (centavos <= 0) return null;
    return lista.find((s) => toCents(s.valor) === centavos) ?? null;
}
