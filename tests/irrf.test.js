import { describe, it, expect } from 'vitest';
import { calcularIRRF } from '../js/core/irrf.js';
import { calcularINSS } from '../js/core/inss.js';
import { getTabelas } from '../js/core/tabelas/index.js';

function irrfDe(brutoCents, ano, mes) {
    const tabela = getTabelas(ano, mes);
    const inss = calcularINSS(brutoCents, tabela.inss).valor;
    return calcularIRRF({ brutoCents, inssCents: inss, tabela });
}

describe('IRRF 2026', () => {
    it('holerite out/2026: base 9.592,92 → 1.729,32', () => {
        const r = irrfDe(1058099, 2026, 10);
        expect(r.base).toBe(959292);
        expect(r.aliquota).toBe('27.5');
        expect(r.valor).toBe(172932);
        expect(r.reducao.aplicavel).toBe(false);
    });

    it('rendimentos de 5.000,00 zeram o imposto (redução de 312,89)', () => {
        const r = irrfDe(500000, 2026, 1);
        expect(r.usaSimplificado).toBe(true);
        expect(r.impostoBruto).toBe(31289);
        expect(r.reducao.tipo).toBe('isencao');
        expect(r.valor).toBe(0);
    });

    it('faixa de transição: 6.000,00', () => {
        // INSS 641,50; base 5.358,50; imposto 564,86; redução 978,62 − 798,87 = 179,75
        const r = irrfDe(600000, 2026, 1);
        expect(r.base).toBe(535850);
        expect(r.impostoBruto).toBe(56486);
        expect(r.reducao.valor).toBe(17975);
        expect(r.valor).toBe(38511);
    });

    it('a partir de 7.350,00 a redução é zero', () => {
        const r = irrfDe(735000, 2026, 1);
        expect(r.reducao.valor).toBe(0);
        expect(r.valor).toBe(r.impostoBruto);
    });

    it('nunca fica negativo', () => {
        expect(irrfDe(0, 2026, 1).valor).toBe(0);
        expect(irrfDe(200000, 2026, 1).valor).toBe(0);
    });
});

describe('IRRF 2025', () => {
    it('jan–abr usa isenção 2.259,20 e simplificado 564,80', () => {
        // 3.000: INSS 253,40 < simplificado 564,80 → base 2.435,20
        const r = irrfDe(300000, 2025, 3);
        expect(r.usaSimplificado).toBe(true);
        expect(r.base).toBe(243520);
        // 2.435,20 × 7,5% = 182,64 − 169,44 = 13,20
        expect(r.valor).toBe(1320);
    });

    it('a partir de maio usa isenção 2.428,80 e simplificado 607,20', () => {
        // 3.000 − 607,20 = 2.392,80 → isento
        const r = irrfDe(300000, 2025, 5);
        expect(r.base).toBe(239280);
        expect(r.valor).toBe(0);
        expect(r.isento).toBe(true);
    });

    it('com INSS maior que o simplificado, deduz o INSS', () => {
        // 6.000 (2025): INSS 113,85 + 114,82 + 167,63 + 253,28 = 649,58 → base 5.350,42
        const r = irrfDe(600000, 2025, 5);
        expect(r.usaSimplificado).toBe(false);
        expect(r.base).toBe(535042);
        // 5.350,42 × 27,5% = 1.471,37 − 908,73 = 562,64
        expect(r.valor).toBe(56264);
    });

    it('2025 não tem redutor', () => {
        const r = irrfDe(500000, 2025, 10);
        expect(r.reducao.aplicavel).toBe(false);
        expect(r.valor).toBeGreaterThan(0);
    });
});
