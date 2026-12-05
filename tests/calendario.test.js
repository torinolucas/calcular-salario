import { describe, it, expect } from 'vitest';
import { pascoa, feriadosNacionais, calcularDias } from '../js/core/calendario.js';

describe('Páscoa', () => {
    it.each([
        [2024, 3, 31],
        [2025, 4, 20],
        [2026, 4, 5],
        [2027, 3, 28],
    ])('%i', (ano, mes, dia) => {
        expect(pascoa(ano)).toEqual({ mes, dia });
    });
});

describe('feriados nacionais', () => {
    it('inclui feriados móveis: Carnaval, Sexta-feira Santa e Corpus Christi', () => {
        const f = feriadosNacionais(2026);
        expect(f).toHaveLength(13);
        expect(f).toContainEqual({ mes: 2, dia: 16, nome: 'Carnaval (segunda-feira)' });
        expect(f).toContainEqual({ mes: 2, dia: 17, nome: 'Carnaval (terça-feira)' });
        expect(f).toContainEqual({ mes: 4, dia: 3, nome: 'Sexta-feira Santa' });
        expect(f).toContainEqual({ mes: 6, dia: 4, nome: 'Corpus Christi' });
    });

    it('fevereiro/2026 com Carnaval: 4 domingos + 2 dias', () => {
        expect(calcularDias(2, 2026)).toMatchObject({ diasNoMes: 28, diasDescanso: 6, diasUteis: 22 });
    });
});

describe('calcularDias', () => {
    it('outubro/2026: 26 úteis e 5 de descanso (4 domingos + 12/10)', () => {
        const r = calcularDias(10, 2026);
        expect(r).toMatchObject({ diasNoMes: 31, diasUteis: 26, diasDescanso: 5, domingos: 4 });
    });

    it('dezembro/2026: 26 úteis e 5 de descanso', () => {
        expect(calcularDias(12, 2026)).toMatchObject({ diasUteis: 26, diasDescanso: 5 });
    });

    it('feriado no domingo não conta duas vezes (15/11/2026)', () => {
        const r = calcularDias(11, 2026);
        expect(r.domingos).toBe(5);
        expect(r.feriados.find((f) => f.dia === 15).domingo).toBe(true);
        expect(r.diasDescanso).toBe(7); // 5 domingos + 2/11 + 20/11
        expect(r.diasUteis).toBe(23);
    });

    it('abril/2026 com Sexta-feira Santa e Tiradentes', () => {
        expect(calcularDias(4, 2026)).toMatchObject({ diasNoMes: 30, diasDescanso: 6, diasUteis: 24 });
    });

    it('fevereiro bissexto', () => {
        expect(calcularDias(2, 2028).diasNoMes).toBe(29);
    });
});
