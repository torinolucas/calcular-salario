import { toCents, mulRound, percent, frac } from './money.js';

/**
 * IRRF mensal.
 *
 * 1. Base = bruto − maior entre INSS e desconto simplificado.
 * 2. Imposto = base × alíquota − parcela a deduzir (arredondado no final).
 * 3. Redutor (quando a tabela tem, ex. 2026), calculado sobre os rendimentos
 *    tributáveis (bruto): até o limite de isenção zera o imposto; na faixa de
 *    transição a redução é constante − coeficiente × rendimentos.
 *
 * @param {{brutoCents: number, inssCents: number, tabela: {irrf: object, redutor: object|null}}} p
 */
export function calcularIRRF({ brutoCents, inssCents, tabela }) {
    const { irrf, redutor } = tabela;
    const simplificado = toCents(irrf.simplificado);
    const usaSimplificado = simplificado > inssCents;
    const deducaoBase = usaSimplificado ? simplificado : inssCents;
    const base = Math.max(0, brutoCents - deducaoBase);

    const faixa = irrf.faixas.find((f) => f.ate === null || base <= toCents(f.ate));
    const deducao = toCents(faixa.deducao);
    const impostoBruto = Math.max(0, mulRound(base, percent(faixa.aliquota)) - deducao);

    const reducao = calcularReducao(brutoCents, impostoBruto, redutor);
    const valor = Math.max(0, impostoBruto - reducao.valor);

    return {
        base,
        deducaoBase,
        usaSimplificado,
        aliquota: faixa.aliquota,
        deducao,
        impostoBruto,
        reducao,
        valor,
        isento: valor === 0,
    };
}

function calcularReducao(rendimentos, imposto, redutor) {
    const nenhuma = { aplicavel: false, tipo: null, valor: 0 };
    if (!redutor || imposto === 0) return nenhuma;

    if (rendimentos <= toCents(redutor.isencaoAte)) {
        return { aplicavel: true, tipo: 'isencao', valor: Math.min(imposto, toCents(redutor.reducaoMaxima)) };
    }
    if (rendimentos <= toCents(redutor.limite)) {
        const bruta = toCents(redutor.constante) - mulRound(rendimentos, frac(redutor.coeficiente));
        return { aplicavel: true, tipo: 'transicao', valor: Math.max(0, Math.min(imposto, bruta)) };
    }
    return nenhuma;
}
