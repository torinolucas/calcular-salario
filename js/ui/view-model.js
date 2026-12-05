import { formatNumber, formatBRL } from '../core/money.js';

export const MESES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/** Transforma o resultado de calcularFolha em textos prontos para a tela. */
export function toViewModel(folha) {
    const { mes, ano } = folha.competencia;
    return {
        titulo: `${MESES[mes - 1] ?? ''} de ${ano}`,
        linhas: folha.rubricas.map((r) => ({
            id: r.id,
            descricao: r.descricao,
            referencia: r.referencia,
            vencimento: r.vencimento ? formatNumber(r.vencimento) : '',
            desconto: r.desconto ? formatNumber(r.desconto) : '',
        })),
        totalVencimentos: formatNumber(folha.totalVencimentos),
        totalDescontos: formatNumber(folha.totalDescontos),
        liquido: formatBRL(folha.liquido),
        rodape: [
            { rotulo: 'Salário Base', valor: formatNumber(folha.rodape.salarioBase) },
            { rotulo: 'Sal. Contr. INSS', valor: formatNumber(folha.rodape.baseINSS) },
            { rotulo: 'Base Cálc. FGTS', valor: formatNumber(folha.rodape.baseFGTS) },
            { rotulo: 'F.G.T.S do Mês', valor: formatNumber(folha.rodape.fgts) },
            { rotulo: 'Base Cálc. IRRF', valor: formatNumber(folha.rodape.baseIRRF) },
            { rotulo: 'Faixa IRRF', valor: folha.rodape.faixaIRRF },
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
