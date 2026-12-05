import { toCents, mulTrunc, percent } from './money.js';

/**
 * INSS progressivo do empregado.
 *
 * Igual à folha de pagamento: a base é limitada ao teto e o desconto de cada
 * faixa é TRUNCADO em centavos antes da soma. A fórmula com "parcela a
 * deduzir" pode dar 1–2 centavos a mais (ex.: 988,09 em vez de 988,07).
 *
 * @param {number} brutoCents salário de contribuição em centavos
 * @param {{faixas: {ate: string, aliquota: string}[]}} tabela
 */
export function calcularINSS(brutoCents, tabela) {
    const teto = toCents(tabela.faixas[tabela.faixas.length - 1].ate);
    const base = Math.max(0, Math.min(brutoCents, teto));

    const faixas = [];
    let anterior = 0;
    let valor = 0;

    for (const faixa of tabela.faixas) {
        const limite = toCents(faixa.ate);
        if (base <= anterior) break;
        const baseFaixa = Math.min(base, limite) - anterior;
        const valorFaixa = mulTrunc(baseFaixa, percent(faixa.aliquota));
        faixas.push({ de: anterior, ate: limite, aliquota: faixa.aliquota, base: baseFaixa, valor: valorFaixa });
        valor += valorFaixa;
        anterior = limite;
    }

    return { valor, base, teto, atingiuTeto: brutoCents >= teto, faixas };
}
