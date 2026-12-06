import {
    parseDecimal, frac, roundDiv, mulTrunc, percent,
    formatFraction, formatNumber, formatDecimal, formatBRL, semZerosFinais,
} from './money.js';
import { getTabelas } from './tabelas/index.js';
import { calcularINSS } from './inss.js';
import { calcularIRRF } from './irrf.js';

/** Divisor mensal de horas: valor da hora = (salário base + bonificação) ÷ 200. */
export const DIVISOR_HORAS = 200;

/** Multiplicadores sobre o valor da hora. */
export const FATORES = {
    he75: { valor: '1.75', texto: '1,75' },
    he100: { valor: '2.00', texto: '2,00' },
    // Hora extra noturna = adicional de H.E. + adicional noturno de 30%.
    heNoturna75: { valor: '2.05', texto: '(1,75 + 0,30)' },
    heNoturna100: { valor: '2.30', texto: '(2,00 + 0,30)' },
    // Sobreaviso: 1/3 do valor da hora.
    sobreaviso: { valor: { num: 1n, den: 3n }, texto: '÷ 3' },
};

export const ALIQUOTA_FGTS = '8';

const RUBRICAS_HORA = [
    { campo: 'sobreaviso', descricao: 'HORAS SOBREAVISO' },
    { campo: 'he75', descricao: 'HORAS EXTRAS 75%' },
    { campo: 'he100', descricao: 'HORAS EXTRAS 100%' },
    { campo: 'heNoturna75', descricao: 'HORAS EXTRAS NOTURNAS 75%' },
    { campo: 'heNoturna100', descricao: 'HORAS EXTRAS NOTURNAS 100%' },
];

/**
 * Ordem das linhas na folha: base, bônus, sobreaviso, horas extras, DSR,
 * depois os descontos. Para mudar a ordem, altere só esta lista.
 */
export const ORDEM_HOLERITE = [
    'salarioBase', 'bonificacao', 'sobreaviso',
    'he75', 'he100', 'heNoturna75', 'heNoturna100',
    'dsr', 'inss', 'irrf',
];

/** Códigos da folha (holerite out/2026). Sem código conhecido: null. */
export const CODIGOS = {
    salarioBase: '8781',
    dsr: '8125',
    he75: '203',
    bonificacao: '204',
    inss: '998',
    irrf: '999',
};

const ROTULOS = {
    salarioBase: 'Salário base',
    bonificacao: 'Bonificação',
    he75: 'Horas extras 75%',
    he100: 'Horas extras 100%',
    heNoturna75: 'H.E. noturnas 75%',
    heNoturna100: 'H.E. noturnas 100%',
    sobreaviso: 'Horas sobreaviso',
    diasUteis: 'Dias úteis',
    diasDescanso: 'Domingos e feriados',
};

/** Lê um campo numérico não negativo; inválido/negativo vira 0 com aviso. */
function lerCampo(entrada, campo, avisos) {
    const p = parseDecimal(entrada[campo]);
    if (p.status === 'invalid') {
        avisos.push(`${ROTULOS[campo]}: valor inválido, considerado 0.`);
        return { num: 0n, den: 1n };
    }
    if (p.num < 0n) {
        avisos.push(`${ROTULOS[campo]}: valor negativo, considerado 0.`);
        return { num: 0n, den: 1n };
    }
    return { num: p.num, den: p.den };
}

function centavos(f) {
    return roundDiv(f.num * 100n, f.den);
}

/**
 * Calcula a folha mensal.
 *
 * Regras de arredondamento (iguais às da folha de pagamento):
 * - cada rubrica é arredondada para centavos (half-up) antes da soma;
 * - o DSR é calculado sobre a soma das variáveis já arredondadas;
 * - cada faixa do INSS é truncada; o FGTS é truncado;
 * - o IRRF é arredondado no final.
 *
 * @param {object} entrada valores em texto ou número:
 *   salarioBase, bonificacao, he75, he100, heNoturna75, heNoturna100,
 *   sobreaviso, diasUteis, diasDescanso, mesRef, anoRef
 */
export function calcularFolha(entrada) {
    const avisos = [];
    const mes = Number(entrada.mesRef);
    const ano = Number(entrada.anoRef);
    const tabela = getTabelas(ano, mes);
    if (tabela.aviso) avisos.push(tabela.aviso);

    const salarioBase = centavos(lerCampo(entrada, 'salarioBase', avisos));
    const bonificacao = centavos(lerCampo(entrada, 'bonificacao', avisos));
    const diasUteis = lerCampo(entrada, 'diasUteis', avisos);
    const diasDescanso = lerCampo(entrada, 'diasDescanso', avisos);

    // Valor da hora exato, em centavos: (base + bônus) / 200.
    const somaHora = BigInt(salarioBase + bonificacao);
    const valorHora = { num: somaHora, den: BigInt(DIVISOR_HORAS) };
    // Exibição com 2 casas; o cálculo usa a fração exata (valorHora).
    const valorHoraTexto = formatFraction(somaHora, 100n * BigInt(DIVISOR_HORAS), 2);

    const rubricas = [];
    const detalhes = [];

    if (salarioBase > 0) {
        rubricas.push({ id: 'salarioBase', descricao: 'DIAS NORMAIS', referencia: '30,00', vencimento: salarioBase });
    }

    detalhes.push({
        id: 'valorHora',
        titulo: 'Valor da hora',
        formula: `(${formatBRL(salarioBase)} + ${formatBRL(bonificacao)}) ÷ ${DIVISOR_HORAS}`,
        resultado: `R$ ${valorHoraTexto}`,
    });

    let variaveis = 0;
    const variaveisRubricas = [];
    for (const r of RUBRICAS_HORA) {
        const horas = lerCampo(entrada, r.campo, avisos);
        if (horas.num === 0n) continue;
        const fator = typeof FATORES[r.campo].valor === 'object' ? FATORES[r.campo].valor : frac(FATORES[r.campo].valor);
        const valor = roundDiv(valorHora.num * horas.num * fator.num, valorHora.den * horas.den * fator.den);
        variaveis += valor;
        const horasTexto = formatDecimal(horas, 2);
        const horasCurto = semZerosFinais(horasTexto);
        const formula = r.campo === 'sobreaviso'
            ? `${horasCurto} h × (R$ ${valorHoraTexto} ÷ 3)`
            : `${horasCurto} h × R$ ${valorHoraTexto} × ${FATORES[r.campo].texto}`;
        variaveisRubricas.push({ id: r.campo, descricao: r.descricao, referencia: horasTexto, vencimento: valor });
        detalhes.push({ id: r.campo, titulo: r.descricao, formula, resultado: formatBRL(valor) });
    }

    // DSR sobre variáveis: variáveis ÷ dias úteis × dias de descanso.
    let dsr = 0;
    if (variaveis > 0) {
        if (diasUteis.num === 0n) {
            avisos.push('Dias úteis igual a 0: DSR não calculado.');
        } else {
            dsr = roundDiv(BigInt(variaveis) * diasDescanso.num * diasUteis.den, diasDescanso.den * diasUteis.num);
        }
        detalhes.push({
            id: 'dsr',
            titulo: 'DSR S/ HORAS EXTRAS',
            formula: `${formatBRL(variaveis)} ÷ ${formatDecimal(diasUteis, 0)} dias úteis × ${formatDecimal(diasDescanso, 0)} dias de descanso`,
            resultado: formatBRL(dsr),
        });
    }
    if (dsr > 0) {
        rubricas.push({ id: 'dsr', descricao: 'DSR S/ HORAS EXTRAS', referencia: formatDecimal(diasDescanso, 2), vencimento: dsr });
    }
    rubricas.push(...variaveisRubricas);

    if (bonificacao > 0) {
        rubricas.push({ id: 'bonificacao', descricao: 'BONUS - COMPETENCIAS', referencia: formatNumber(bonificacao), vencimento: bonificacao });
    }

    const bruto = salarioBase + bonificacao + variaveis + dsr;

    const inss = calcularINSS(bruto, tabela.inss);
    const irrf = calcularIRRF({ brutoCents: bruto, inssCents: inss.valor, tabela });
    const fgts = mulTrunc(bruto, percent(ALIQUOTA_FGTS));

    if (inss.valor > 0) {
        rubricas.push({
            id: 'inss',
            descricao: 'I.N.S.S.',
            referencia: formatFraction(BigInt(inss.valor) * 100n, BigInt(bruto), 2),
            desconto: inss.valor,
        });
    }
    if (irrf.valor > 0) {
        rubricas.push({ id: 'irrf', descricao: 'IMPOSTO DE RENDA', referencia: formatDecimal(irrf.aliquota, 2), desconto: irrf.valor });
    }

    detalhes.push({
        id: 'inss',
        titulo: `INSS (tabela ${tabela.ano}, faixas truncadas)`,
        formula: inss.faixas.length
            ? inss.faixas.map((f) => `${formatNumber(f.base)} × ${semZerosFinais(formatDecimal(f.aliquota, 2))}% = ${formatNumber(f.valor)}`).join(' + ')
            : 'Sem contribuição',
        resultado: formatBRL(inss.valor) + (inss.atingiuTeto ? ` (teto ${formatBRL(inss.teto)})` : ''),
    });

    let formulaIRRF = `(${formatBRL(bruto)} − ${irrf.usaSimplificado ? 'desconto simplificado' : 'INSS'} ${formatBRL(irrf.deducaoBase)}) = base ${formatBRL(irrf.base)}`;
    if (irrf.aliquota === '0') {
        formulaIRRF += ' → faixa isenta';
    } else {
        formulaIRRF += ` × ${semZerosFinais(formatDecimal(irrf.aliquota, 2))}% − ${formatBRL(irrf.deducao)} = ${formatBRL(irrf.impostoBruto)}`;
    }
    if (irrf.reducao.aplicavel) {
        formulaIRRF += ` − redução Lei 15.270/2025 ${formatBRL(irrf.reducao.valor)}`;
    }
    detalhes.push({ id: 'irrf', titulo: `IRRF (tabela ${tabela.ano})`, formula: formulaIRRF, resultado: formatBRL(irrf.valor) });

    const totalVencimentos = rubricas.reduce((s, r) => s + (r.vencimento ?? 0), 0);
    const totalDescontos = rubricas.reduce((s, r) => s + (r.desconto ?? 0), 0);

    const posicao = (id) => ORDEM_HOLERITE.indexOf(id);
    const rubricasOrdenadas = rubricas
        .map((r) => ({ codigo: CODIGOS[r.id] ?? null, ...r }))
        .sort((a, b) => posicao(a.id) - posicao(b.id));

    return {
        competencia: { mes, ano, anoTabela: tabela.ano },
        rubricas: rubricasOrdenadas,
        totalVencimentos,
        totalDescontos,
        liquido: totalVencimentos - totalDescontos,
        rodape: {
            salarioBase,
            baseINSS: inss.base,
            baseFGTS: bruto,
            fgts,
            baseIRRF: irrf.base,
            faixaIRRF: formatDecimal(irrf.aliquota, 2),
        },
        inss,
        irrf,
        detalhes,
        avisos,
    };
}
