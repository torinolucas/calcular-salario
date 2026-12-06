import { describe, it, expect } from 'vitest';
import { parseParams, toParams } from '../js/ui/url-state.js';
import { toViewModel, descreverDias } from '../js/ui/view-model.js';
import { calcularFolha } from '../js/core/folha.js';
import { calcularDias } from '../js/core/calendario.js';

const HOJE = new Date(2026, 11, 5); // 5/12/2026

describe('parseParams', () => {
    it('lê o link de exemplo do usuário', () => {
        const s = parseParams('?salarioBase=7864.73&bonificacao=2500&he75=2&mesRef=12&anoRef=2026&diasUteis=26&diasDescanso=5', HOJE);
        expect(s.valores).toEqual({ salarioBase: '7864.73', bonificacao: '2500', he75: '2', diasUteis: '26', diasDescanso: '5' });
        expect(s.mesRef).toBe(12);
        expect(s.anoRef).toBe(2026);
        expect(s.diasManuais).toEqual({ diasUteis: true, diasDescanso: true });
        expect(s.ignorados).toEqual([]);
    });

    it('sem mesRef/anoRef usa a data atual', () => {
        const s = parseParams('?salarioBase=4065', HOJE);
        expect([s.mesRef, s.anoRef]).toEqual([12, 2026]);
        expect(s.diasManuais).toEqual({ diasUteis: false, diasDescanso: false });
    });

    it('respeita 0 e ignora inválidos', () => {
        const s = parseParams('?diasDescanso=0&he75=abc&he100=-1&mesRef=13&anoRef=x', HOJE);
        expect(s.valores).toEqual({ diasDescanso: '0' });
        expect(s.ignorados).toEqual(['he75', 'he100', 'mesRef', 'anoRef']);
        expect(s.mesRef).toBe(12);
    });

    it('aceita vírgula decimal', () => {
        expect(parseParams('?he75=6,5', HOJE).valores.he75).toBe('6.5');
    });
});

describe('toParams', () => {
    it('inclui dias só quando manuais', () => {
        const valores = { salarioBase: '7864.73', bonificacao: '2500', he75: '2', he100: '', diasUteis: '26', diasDescanso: '5' };
        expect(toParams({ valores, mesRef: 10, anoRef: 2026 }))
            .toBe('salarioBase=7864.73&bonificacao=2500&he75=2&mesRef=10&anoRef=2026');
        expect(toParams({ valores, mesRef: 10, anoRef: 2026, diasManuais: { diasUteis: true, diasDescanso: true } }))
            .toBe('salarioBase=7864.73&bonificacao=2500&he75=2&diasUteis=26&diasDescanso=5&mesRef=10&anoRef=2026');
    });

    it('ida e volta preserva o estado', () => {
        const original = parseParams('?salarioBase=7864.73&bonificacao=2500&he75=2&mesRef=12&anoRef=2026&diasUteis=26&diasDescanso=5', HOJE);
        expect(parseParams(`?${toParams(original)}`, HOJE)).toEqual(original);
    });
});

describe('toViewModel', () => {
    it('monta o quadro do holerite de out/2026', () => {
        const vm = toViewModel(calcularFolha({
            salarioBase: '7864.73', bonificacao: '2500', he75: '2',
            mesRef: '10', anoRef: '2026', diasUteis: '26', diasDescanso: '5',
        }));
        expect(vm.titulo).toBe('Outubro de 2026');
        expect(vm.linhas.map((l) => [l.descricao, l.referencia, l.vencimento, l.desconto])).toEqual([
            ['DIAS NORMAIS', '30 d', '7.864,73', ''],
            ['DSR S/ HORAS EXTRAS', '5 d', '34,88', ''],
            ['HORAS EXTRAS 75%', '2 h', '181,38', ''],
            ['BONUS - COMPETENCIAS', '—', '2.500,00', ''],
            ['I.N.S.S.', '9,34%', '', '988,07'],
            ['IMPOSTO DE RENDA', '27,5%', '', '1.729,32'],
        ]);
        expect(vm.totalVencimentos).toBe('10.580,99');
        expect(vm.totalDescontos).toBe('2.717,39');
        expect(vm.liquido).toBe('R$ 7.863,60');
        expect(vm.kpis).toEqual({
            bruto: 'R$ 10.580,99',
            descontos: 'R$ 2.717,39',
            liquido: 'R$ 7.863,60',
            percentualDescontos: '25,68% do bruto',
        });
        expect(vm.rodape.map((r) => r.valor)).toEqual([
            'R$ 7.864,73', 'R$ 8.475,55', 'R$ 10.580,99', 'R$ 846,47', 'R$ 9.592,92', '27,5%',
        ]);
    });
});

describe('descreverDias', () => {
    it('lista os feriados do mês', () => {
        expect(descreverDias(calcularDias(10, 2026), 10, 2026))
            .toBe('Outubro de 2026: 4 domingos e feriado: 12/10 Nossa Senhora Aparecida.');
        expect(descreverDias(calcularDias(11, 2026), 11, 2026))
            .toMatch(/^Novembro de 2026: 5 domingos e feriados: 02\/11 Finados, 15\/11 .*\(domingo\)/);
        expect(descreverDias(calcularDias(3, 2026), 3, 2026))
            .toBe('Março de 2026: 5 domingos, sem feriados.');
    });
});
