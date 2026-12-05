import { describe, it, expect } from 'vitest';
import { calcularINSS } from '../js/core/inss.js';
import { getTabelas } from '../js/core/tabelas/index.js';

const inss2026 = getTabelas(2026, 10).inss;
const inss2025 = getTabelas(2025, 10).inss;

describe('INSS 2026', () => {
    it('holerite out/2026: bruto 10.580,99 → 988,07 (faixas truncadas)', () => {
        const r = calcularINSS(1058099, inss2026);
        expect(r.base).toBe(847555);
        expect(r.faixas.map((f) => f.valor)).toEqual([12157, 11536, 17417, 57697]);
        expect(r.valor).toBe(98807);
        expect(r.atingiuTeto).toBe(true);
    });

    it('base exatamente no teto dá o mesmo valor', () => {
        expect(calcularINSS(847555, inss2026).valor).toBe(98807);
    });

    it('limites de faixa', () => {
        expect(calcularINSS(162100, inss2026).valor).toBe(12157); // 121,575 → 121,57
        expect(calcularINSS(100000, inss2026).valor).toBe(7500);
        expect(calcularINSS(290284, inss2026).valor).toBe(12157 + 11536);
    });

    it('zero', () => {
        expect(calcularINSS(0, inss2026).valor).toBe(0);
        expect(calcularINSS(0, inss2026).faixas).toEqual([]);
    });
});

describe('INSS 2025', () => {
    it('teto 8.157,41', () => {
        const r = calcularINSS(1000000, inss2025);
        expect(r.base).toBe(815741);
        // 113,85 + 114,82 + 167,63 + 555,32
        expect(r.valor).toBe(11385 + 11482 + 16763 + 55532);
    });
});

describe('getTabelas', () => {
    it('ano sem tabela usa o mais próximo e avisa', () => {
        const t = getTabelas(2030, 1);
        expect(t.ano).toBe(2026);
        expect(t.aviso).toMatch(/2030/);
        expect(getTabelas(2020, 1).ano).toBe(2025);
    });
    it('ano conhecido não avisa', () => {
        expect(getTabelas(2026, 10).aviso).toBeNull();
    });
    it('IRRF 2025 muda em maio', () => {
        expect(getTabelas(2025, 4).irrf.simplificado).toBe('564.80');
        expect(getTabelas(2025, 5).irrf.simplificado).toBe('607.20');
    });
});
