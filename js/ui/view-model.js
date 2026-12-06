import { formatNumber, formatBRL, semZerosFinais } from '../core/money.js';

export const MESES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const RUBRICAS_HORA = ['he75', 'he100', 'heNoturna75', 'heNoturna100', 'sobreaviso'];

/**
 * Referência com unidade explícita:
 * dias → "30 d", horas → "2 h", alíquotas → "9,34%" / "27,5%".
 */
export function referenciaComUnidade(rubrica) {
    const ref = rubrica.referencia ?? '';
    if (rubrica.id === 'salarioBase' || rubrica.id === 'dsr') return `${semZerosFinais(ref)} d`;
    if (RUBRICAS_HORA.includes(rubrica.id)) return `${semZerosFinais(ref)} h`;
    if (rubrica.id === 'inss' || rubrica.id === 'irrf') return `${semZerosFinais(ref)}%`;
    return '—';
}

function faixaIRRF(texto) {
    return texto === '0,00' ? 'Isento' : `${semZerosFinais(texto)}%`;
}

/** Transforma o resultado de calcularFolha em textos prontos para a tela. */
export function toViewModel(folha) {
    const { mes, ano } = folha.competencia;
    return {
        titulo: `${MESES[mes - 1] ?? ''} de ${ano}`,
        linhas: folha.rubricas.map((r) => ({
            id: r.id,
            codigo: r.codigo ?? '',
            descricao: r.descricao,
            referencia: referenciaComUnidade(r),
            vencimento: r.vencimento ? formatNumber(r.vencimento) : '',
            desconto: r.desconto ? formatNumber(r.desconto) : '',
        })),
        totalVencimentos: formatNumber(folha.totalVencimentos),
        totalDescontos: formatNumber(folha.totalDescontos),
        liquido: formatBRL(folha.liquido),
        kpis: {
            bruto: formatBRL(folha.totalVencimentos),
            descontos: formatBRL(folha.totalDescontos),
            liquido: formatBRL(folha.liquido),
            percentualDescontos: folha.totalVencimentos
                ? `${semZerosFinais(formatNumber(Math.round((folha.totalDescontos * 10000) / folha.totalVencimentos)))}% do bruto`
                : '',
        },
        rodape: [
            { rotulo: 'Salário base', valor: formatBRL(folha.rodape.salarioBase) },
            { rotulo: 'Sal. contr. INSS', valor: formatBRL(folha.rodape.baseINSS) },
            { rotulo: 'Base cálc. FGTS', valor: formatBRL(folha.rodape.baseFGTS) },
            { rotulo: 'FGTS do mês', valor: formatBRL(folha.rodape.fgts) },
            { rotulo: 'Base cálc. IRRF', valor: formatBRL(folha.rodape.baseIRRF) },
            { rotulo: 'Faixa IRRF', valor: faixaIRRF(folha.rodape.faixaIRRF) },
        ],
        detalhes: folha.detalhes,
        avisos: folha.avisos,
    };
}

/** Texto curto sobre os dias calculados pelo calendário. */
export function descreverDias(dias, mes, ano) {
    const nome = `${MESES[mes - 1]} de ${ano}`;
    const feriados = dias.feriados.map((f) =>
        `${String(f.dia).padStart(2, '0')}/${String(f.mes).padStart(2, '0')} ${f.nome}${f.domingo ? ' (domingo)' : ''}`);
    const domingos = `${dias.domingos} domingo${dias.domingos === 1 ? '' : 's'}`;
    return feriados.length
        ? `${nome}: ${domingos} e ${feriados.length === 1 ? 'feriado' : 'feriados'}: ${feriados.join(', ')}.`
        : `${nome}: ${domingos}, sem feriados.`;
}
