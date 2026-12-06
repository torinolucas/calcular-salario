import { describe, it, expect } from 'vitest';
import { calcularFolha } from '../js/core/folha.js';

// Holerite real de outubro/2026 (CloudDog), usado como teste de regressão.
const HOLERITE_OUT_2026 = {
    salarioBase: '7864.73',
    bonificacao: '2500',
    he75: '2',
    mesRef: '10',
    anoRef: '2026',
    diasUteis: '26',
    diasDescanso: '5',
};

describe('holerite outubro/2026', () => {
    const folha = calcularFolha(HOLERITE_OUT_2026);
    const porId = Object.fromEntries(folha.rubricas.map((r) => [r.id, r]));

    it('rubricas iguais ao holerite', () => {
        expect(folha.rubricas.map((r) => r.id)).toEqual(['salarioBase', 'bonificacao', 'he75', 'dsr', 'inss', 'irrf']);
        expect(folha.rubricas.map((r) => r.codigo)).toEqual(['8781', '204', '203', '8125', '998', '999']);
        expect(porId.salarioBase).toMatchObject({ descricao: 'DIAS NORMAIS', referencia: '30,00', vencimento: 786473 });
        expect(porId.dsr).toMatchObject({ descricao: 'DSR S/ HORAS EXTRAS', vencimento: 3488 });
        expect(porId.he75).toMatchObject({ descricao: 'HORAS EXTRAS 75%', referencia: '2,00', vencimento: 18138 });
        expect(porId.bonificacao).toMatchObject({ referencia: '2.500,00', vencimento: 250000 });
        expect(porId.inss).toMatchObject({ referencia: '9,34', desconto: 98807 });
        expect(porId.irrf).toMatchObject({ referencia: '27,50', desconto: 172932 });
    });

    it('totais e líquido', () => {
        expect(folha.totalVencimentos).toBe(1058099);
        expect(folha.totalDescontos).toBe(271739);
        expect(folha.liquido).toBe(786360);
    });

    it('rodapé', () => {
        expect(folha.rodape).toEqual({
            salarioBase: 786473,
            baseINSS: 847555,
            baseFGTS: 1058099,
            fgts: 84647,
            baseIRRF: 959292,
            faixaIRRF: '27,50',
        });
    });

    it('sem avisos', () => {
        expect(folha.avisos).toEqual([]);
    });

    it('detalha o valor da hora com 2 casas na exibição', () => {
        // Exibido com 2 casas; a H.E. usa a hora exata 51,82365 (181,38, não 181,37).
        expect(folha.detalhes.find((d) => d.id === 'valorHora').resultado).toBe('R$ 51,82');
        expect(folha.detalhes.find((d) => d.id === 'he75').formula).toBe('2 h × R$ 51,82 × 1,75');
    });
});

describe('demais regras', () => {
    const base = { salarioBase: '4065', mesRef: '10', anoRef: '2026', diasUteis: '26', diasDescanso: '5' };

    it('entradas vazias dão folha zerada', () => {
        const f = calcularFolha({ mesRef: '10', anoRef: '2026' });
        expect(f.rubricas).toEqual([]);
        expect(f.liquido).toBe(0);
    });

    it('ordem: base, bônus, sobreaviso, horas extras, DSR, descontos', () => {
        // Salário acima do redutor de 2026 para ter IRRF na folha.
        const f = calcularFolha({ ...base, salarioBase: '7000', bonificacao: '250', he75: '1', he100: '1', heNoturna75: '1', heNoturna100: '1', sobreaviso: '3' });
        expect(f.rubricas.map((r) => r.id)).toEqual([
            'salarioBase', 'bonificacao', 'sobreaviso', 'he75', 'he100', 'heNoturna75', 'heNoturna100', 'dsr', 'inss', 'irrf',
        ]);
    });

    it('fatores das horas extras e do sobreaviso', () => {
        // hora = 4.065 / 200 = 20,325
        const f = calcularFolha({ ...base, he100: '1', heNoturna75: '1', heNoturna100: '1', sobreaviso: '3' });
        const v = Object.fromEntries(f.rubricas.map((r) => [r.id, r.vencimento]));
        expect(v.he100).toBe(4065);       // 20,325 × 2,00 = 40,65
        expect(v.heNoturna75).toBe(4167); // 20,325 × 2,05 = 41,66625
        expect(v.heNoturna100).toBe(4675); // 20,325 × 2,30 = 46,7475
        expect(v.sobreaviso).toBe(2033);  // 3 × 20,325 / 3 = 20,325
    });

    it('dias úteis 0 não divide por zero', () => {
        const f = calcularFolha({ ...base, he75: '2', diasUteis: '0' });
        expect(f.rubricas.some((r) => r.id === 'dsr')).toBe(false);
        expect(f.avisos.join()).toMatch(/Dias úteis igual a 0/);
    });

    it('descanso 0 é respeitado (não vira 5)', () => {
        const f = calcularFolha({ ...base, he75: '2', diasDescanso: '0' });
        expect(f.rubricas.some((r) => r.id === 'dsr')).toBe(false);
    });

    it('negativos e inválidos viram 0 com aviso', () => {
        const f = calcularFolha({ ...base, he75: '-3', he100: 'abc' });
        expect(f.rubricas.some((r) => r.id === 'he75' || r.id === 'he100')).toBe(false);
        expect(f.avisos).toHaveLength(2);
    });

    it('ano sem tabela avisa', () => {
        const f = calcularFolha({ ...base, anoRef: '2031' });
        expect(f.competencia.anoTabela).toBe(2026);
        expect(f.avisos[0]).toMatch(/2031/);
    });

    it('salário isento pelo redutor 2026 não tem rubrica de IRRF', () => {
        const f = calcularFolha({ ...base, salarioBase: '4500' });
        expect(f.rubricas.some((r) => r.id === 'irrf')).toBe(false);
    });
});
