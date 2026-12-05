import t2025 from './2025.js';
import t2026 from './2026.js';

/** Para incluir um ano novo: crie tabelas/AAAA.js e adicione aqui. */
export const TABELAS = [t2025, t2026];

export const ANOS_DISPONIVEIS = TABELAS.map((t) => t.ano);

/**
 * Seleciona as tabelas vigentes na competência (mês/ano).
 * Para um ano sem tabela, usa o ano mais próximo e devolve um aviso.
 * @returns {{ano: number, inss: object, irrf: object, redutor: object|null, aviso: string|null}}
 */
export function getTabelas(ano, mes) {
    const anoNum = Number(ano);
    const mesNum = Math.min(12, Math.max(1, Number(mes) || 1));

    let tabela = TABELAS.find((t) => t.ano === anoNum);
    let aviso = null;

    if (!tabela) {
        tabela = TABELAS.reduce((melhor, t) =>
            Math.abs(t.ano - anoNum) < Math.abs(melhor.ano - anoNum) ? t : melhor);
        aviso = `Não há tabela de INSS/IRRF para ${Number.isFinite(anoNum) ? anoNum : 'o ano informado'}. ` +
            `Usando a tabela de ${tabela.ano}.`;
    }

    const irrf = [...tabela.irrf]
        .sort((a, b) => a.aPartirDoMes - b.aPartirDoMes)
        .filter((v) => v.aPartirDoMes <= mesNum)
        .pop() ?? tabela.irrf[0];

    return { ano: tabela.ano, inss: tabela.inss, irrf, redutor: tabela.redutor, aviso };
}
