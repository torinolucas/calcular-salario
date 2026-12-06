import { describe, it, expect } from 'vitest';
import {
    CHAVE_SALARIOS, carregarSalarios, salvarSalarios, adicionarSalario, removerSalario, encontrarPorValor,
} from '../js/ui/salarios.js';

function memoria(inicial = {}) {
    const dados = { ...inicial };
    return {
        getItem: (k) => (k in dados ? dados[k] : null),
        setItem: (k, v) => { dados[k] = String(v); },
        dados,
    };
}

describe('salários salvos', () => {
    it('adiciona, ordena por valor e normaliza o valor', () => {
        let { lista, erro } = adicionarSalario([], 'L17', '10.000,00');
        expect(erro).toBeNull();
        ({ lista } = adicionarSalario(lista, '  L13 ', '5000'));
        expect(lista).toEqual([{ nome: 'L13', valor: '5000' }, { nome: 'L17', valor: '10000' }]);
    });

    it('mesmo nome atualiza o valor (sem diferenciar maiúsculas)', () => {
        const { lista } = adicionarSalario([{ nome: 'L13', valor: '5000' }], 'l13', '5500');
        expect(lista).toEqual([{ nome: 'l13', valor: '5500' }]);
        expect(adicionarSalario([{ nome: 'L13', valor: '5000' }], 'L13', '1').atualizado).toBe(true);
    });

    it('valida nome e valor', () => {
        expect(adicionarSalario([], '', '5000').erro).toMatch(/nome/);
        expect(adicionarSalario([], 'L13', '').erro).toMatch(/valor/);
        expect(adicionarSalario([], 'L13', '0').erro).toMatch(/valor/);
        expect(adicionarSalario([], 'L13', 'abc').erro).toMatch(/valor/);
        expect(adicionarSalario([], 'x'.repeat(41), '5000').erro).toMatch(/40/);
    });

    it('remove pelo nome', () => {
        const lista = [{ nome: 'L13', valor: '5000' }, { nome: 'L17', valor: '10000' }];
        expect(removerSalario(lista, 'L13')).toEqual([{ nome: 'L17', valor: '10000' }]);
    });

    it('encontra pelo valor digitado em qualquer formato', () => {
        const lista = [{ nome: 'L13', valor: '5000' }];
        expect(encontrarPorValor(lista, '5.000,00')?.nome).toBe('L13');
        expect(encontrarPorValor(lista, '5000.00')?.nome).toBe('L13');
        expect(encontrarPorValor(lista, '5001')).toBeNull();
        expect(encontrarPorValor(lista, '')).toBeNull();
    });

    it('salva e carrega; ignora dados corrompidos', () => {
        const s = memoria();
        salvarSalarios(s, [{ nome: 'L13', valor: '5000' }]);
        expect(carregarSalarios(s)).toEqual([{ nome: 'L13', valor: '5000' }]);
        expect(carregarSalarios(memoria({ [CHAVE_SALARIOS]: '{quebrado' }))).toEqual([]);
        expect(carregarSalarios(memoria({ [CHAVE_SALARIOS]: '[{"nome":1},{"nome":"ok","valor":"10"}]' })))
            .toEqual([{ nome: 'ok', valor: '10' }]);
    });
});
