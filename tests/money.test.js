import { describe, it, expect } from 'vitest';
import {
    toCents, mulRound, mulTrunc, frac, percent, parseDecimal,
    formatBRL, formatNumber, formatFraction, roundDiv, truncDiv,
} from '../js/core/money.js';

describe('toCents', () => {
    it('converte texto direto para centavos, sem float', () => {
        expect(toCents('7864.73')).toBe(786473);
        expect(toCents('10580.99')).toBe(1058099);
        expect(toCents('0.29')).toBe(29);
    });
    it('aceita vírgula e separador de milhar brasileiro', () => {
        expect(toCents('7.864,73')).toBe(786473);
        expect(toCents('6,5')).toBe(650);
    });
    it('trata zero, vazio e inválido como 0', () => {
        expect(toCents('0')).toBe(0);
        expect(toCents('')).toBe(0);
        expect(toCents(null)).toBe(0);
        expect(toCents('abc')).toBe(0);
    });
    it('aceita números', () => {
        expect(toCents(2500)).toBe(250000);
        expect(toCents(0.1 + 0.2)).toBe(30);
    });
});

describe('parseDecimal', () => {
    it('informa o status', () => {
        expect(parseDecimal('').status).toBe('empty');
        expect(parseDecimal('1e3').status).toBe('invalid');
        expect(parseDecimal('-2').status).toBe('ok');
    });
});

describe('arredondamento', () => {
    it('rubrica arredonda half-up: 181,382775 → 181,38', () => {
        // 2h × 51,82365 × 1,75
        expect(mulRound(1036473, { num: 2n * 175n, den: 200n * 100n })).toBe(18138);
    });
    it('faixa do INSS trunca: 576,9792 → 576,97', () => {
        expect(mulTrunc(412128, percent('14'))).toBe(57697);
    });
    it('half-up em 0,5 exato', () => {
        expect(roundDiv(5n, 10n)).toBe(1);
        expect(roundDiv(-5n, 10n)).toBe(-1);
        expect(truncDiv(19n, 10n)).toBe(1);
    });
    it('evita o erro clássico 0,1 + 0,2', () => {
        expect(toCents('0.1') + toCents('0.2')).toBe(toCents('0.3'));
    });
    it('frac representa decimais exatamente', () => {
        expect(frac('1.75')).toEqual({ num: 7n, den: 4n });
    });
});

describe('formatação', () => {
    it('formata em pt-BR', () => {
        expect(formatNumber(1058099)).toBe('10.580,99');
        expect(formatNumber(5)).toBe('0,05');
        expect(formatBRL(786360)).toBe('R$ 7.863,60');
        expect(formatBRL(-100)).toBe('-R$ 1,00');
        expect(formatFraction(5182365n, 100000n, 5)).toBe('51,82365');
    });
});

import { normalizarDecimal, formatarEntradaMoeda, semZerosFinais } from '../js/core/money.js';

describe('entrada em moeda', () => {
    it('normaliza o texto digitado para a forma do cálculo/URL', () => {
        expect(normalizarDecimal('7.864,73')).toBe('7864.73');
        expect(normalizarDecimal('7864,73')).toBe('7864.73');
        expect(normalizarDecimal('7864.73')).toBe('7864.73');
        expect(normalizarDecimal('4.000,00')).toBe('4000');
        expect(normalizarDecimal('4.000')).toBe('4000');
        expect(normalizarDecimal('1.250.000')).toBe('1250000');
        expect(normalizarDecimal('4.5')).toBe('4.5');
        expect(normalizarDecimal('2500')).toBe('2500');
        expect(normalizarDecimal('')).toBe('');
        expect(normalizarDecimal('abc')).toBe('abc');
    });

    it('formata como moeda pt-BR', () => {
        expect(formatarEntradaMoeda('4000')).toBe('4.000,00');
        expect(formatarEntradaMoeda('7864.73')).toBe('7.864,73');
        expect(formatarEntradaMoeda('7.864,73')).toBe('7.864,73');
        expect(formatarEntradaMoeda('4.000')).toBe('4.000,00');
        expect(formatarEntradaMoeda('')).toBe('');
    });

    it('remove zeros finais', () => {
        expect(semZerosFinais('30,00')).toBe('30');
        expect(semZerosFinais('27,50')).toBe('27,5');
        expect(semZerosFinais('9,34')).toBe('9,34');
        expect(semZerosFinais('2.500,00')).toBe('2.500');
    });
});

import { mascararMoeda } from '../js/core/money.js';

describe('máscara de moeda ao digitar', () => {
    it('os dois últimos dígitos são os centavos', () => {
        expect(mascararMoeda('1')).toBe('0,01');
        expect(mascararMoeda('12')).toBe('0,12');
        expect(mascararMoeda('123')).toBe('1,23');
        expect(mascararMoeda('12345')).toBe('123,45');
        expect(mascararMoeda('786473')).toBe('7.864,73');
    });

    it('reformata o texto já mascarado ao continuar digitando ou apagar', () => {
        expect(mascararMoeda('123,456')).toBe('1.234,56');
        expect(mascararMoeda('123,4')).toBe('12,34');
        expect(mascararMoeda('0,0')).toBe('0,00');
    });

    it('colar valor formatado mantém o valor', () => {
        expect(mascararMoeda('7.864,73')).toBe('7.864,73');
        expect(mascararMoeda('R$ 10.000,00')).toBe('10.000,00');
    });

    it('vazio, sem dígitos e limite', () => {
        expect(mascararMoeda('')).toBe('');
        expect(mascararMoeda('abc')).toBe('');
        expect(mascararMoeda('1234567890123')).toBe('123.456.789,01');
    });
});
