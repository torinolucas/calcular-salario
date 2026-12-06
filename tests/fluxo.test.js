// @vitest-environment jsdom
/**
 * Fluxo completo da página (index.html + js/main.js) num navegador simulado.
 * Cada teste carrega a página do zero com a URL informada.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// No ambiente jsdom o import.meta.url não é file://; usa a raiz do projeto.
const HTML = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
const BODY = HTML.slice(HTML.indexOf('<body>') + 6, HTML.lastIndexOf('</body>'));

const $ = (id) => document.getElementById(id);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const DEBOUNCE = 200;

async function abrir(search = '') {
    history.replaceState(null, '', `/calcular-salario/${search}`);
    document.body.innerHTML = BODY;
    document.title = 'Calculadora de Salário Líquido';
    delete document.documentElement.dataset.theme;
    vi.resetModules();
    await import('../js/main.js');
}

/** Simula o usuário mudando um campo (dispara "input" como o navegador). */
async function mudar(id, valor) {
    $(id).value = valor;
    $(id).dispatchEvent(new Event('input', { bubbles: true }));
    await espera(DEBOUNCE);
}

const dias = () => [$('diasUteis').value, $('diasDescanso').value];
const linhas = () => [...$('linhas').rows].map((r) => [...r.cells].map((c) => c.textContent));
const params = () => Object.fromEntries(new URLSearchParams(location.search));

beforeEach(() => {
    window.print = vi.fn();
    Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    localStorage.clear();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('carregar link', () => {
    it('holerite out/2026 reproduzido na tela', async () => {
        await abrir('?salarioBase=7864.73&bonificacao=2500&he75=2&mesRef=10&anoRef=2026&diasUteis=26&diasDescanso=5');
        expect($('salarioBase').value).toBe('7.864,73');
        expect($('mesRef').value).toBe('10');
        expect($('competencia').textContent).toBe('Outubro de 2026');
        expect(linhas()).toEqual([
            ['8781', 'DIAS NORMAIS', '30,00', '7.864,73', ''],
            ['204', 'BONUS - COMPETENCIAS', '2.500,00', '2.500,00', ''],
            ['203', 'HORAS EXTRAS 75%', '2,00', '181,38', ''],
            ['8125', 'DSR S/ HORAS EXTRAS', '5,00', '34,88', ''],
            ['998', 'I.N.S.S.', '9,34', '', '988,07'],
            ['999', 'IMPOSTO DE RENDA', '27,50', '', '1.729,32'],
        ]);
        expect($('totalVencimentos').textContent).toBe('10.580,99');
        expect($('totalDescontos').textContent).toBe('2.717,39');
        expect($('liquido').textContent).toBe('R$ 7.863,60');
        expect([...$('rodape').querySelectorAll('dd')].map((d) => d.textContent))
            .toEqual(['7.864,73', '8.475,55', '10.580,99', '846,47', '9.592,92', '27,50']);
        expect($('avisos').children).toHaveLength(0);
    });

    it('link da versão publicada (com campos zerados) abre igual', async () => {
        await abrir('?salarioBase=8651.20&bonificacao=2500&he75=2&he100=0&heNoturna75=0&heNoturna100=0&sobreaviso=0&mesRef=11&anoRef=2026&diasUteis=23&diasDescanso=7');
        expect($('mesRef').value).toBe('11');
        expect(dias()).toEqual(['23', '7']);
        expect(linhas().map((l) => l[1])).toEqual([
            'DIAS NORMAIS', 'BONUS - COMPETENCIAS', 'HORAS EXTRAS 75%', 'DSR S/ HORAS EXTRAS', 'I.N.S.S.', 'IMPOSTO DE RENDA',
        ]);
        expect($('avisos').children).toHaveLength(0);
    });

    it('sem mesRef/anoRef usa o mês atual e calcula os dias', async () => {
        await abrir('?salarioBase=4000');
        const hoje = new Date();
        expect($('mesRef').value).toBe(String(hoje.getMonth() + 1));
        expect($('anoRef').value).toBe(String(hoje.getFullYear()));
        expect(Number($('diasUteis').value) + Number($('diasDescanso').value))
            .toBe(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate());
    });

    it('sem salário mostra estado vazio e desativa o PDF', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        expect($('vazio').hidden).toBe(false);
        expect($('holerite').hidden).toBe(true);
        expect($('baixarPdf').disabled).toBe(true);
    });

    it('parâmetro inválido gera aviso', async () => {
        await abrir('?salarioBase=4000&he75=abc&mesRef=10&anoRef=2026');
        expect($('avisos').textContent).toMatch(/he75/);
    });
});

describe('trocar mês e ano', () => {
    it('trocar o mês recalcula dias úteis e de descanso', async () => {
        await abrir('?salarioBase=4000&mesRef=10&anoRef=2026');
        expect(dias()).toEqual(['26', '5']);

        await mudar('mesRef', '11'); // 5 domingos + 02/11 + 20/11 (15/11 é domingo)
        expect(dias()).toEqual(['23', '7']);
        expect($('competencia').textContent).toBe('Novembro de 2026');
        expect($('diasInfo').textContent).toMatch(/Novembro de 2026/);

        await mudar('mesRef', '2'); // 4 domingos + Carnaval (16 e 17/02)
        expect(dias()).toEqual(['22', '6']);
        expect(params()).toMatchObject({ mesRef: '2', anoRef: '2026' });
    });

    it('trocar o mês recalcula mesmo quando o link trouxe os dias', async () => {
        await abrir('?salarioBase=8651.20&bonificacao=2500&he75=2&mesRef=11&anoRef=2026&diasUteis=23&diasDescanso=7');
        await mudar('mesRef', '12');
        expect(dias()).toEqual(['26', '5']);
        expect(params()).not.toHaveProperty('diasUteis');
        expect(linhas().find((l) => l[1] === 'DSR S/ HORAS EXTRAS')[2]).toBe('5,00');
    });

    it('trocar o mês descarta dias editados à mão', async () => {
        await abrir('?salarioBase=4000&he75=2&mesRef=10&anoRef=2026');
        await mudar('diasDescanso', '9');
        expect($('usarCalendario').hidden).toBe(false);
        await mudar('mesRef', '11');
        expect(dias()).toEqual(['23', '7']);
        expect($('usarCalendario').hidden).toBe(true);
    });

    it('trocar o ano recalcula dias e troca a tabela', async () => {
        await abrir('?salarioBase=10000&mesRef=10&anoRef=2026');
        const inss2026 = linhas().find((l) => l[1] === 'I.N.S.S.')[4];
        await mudar('anoRef', '2025');
        // out/2025: 4 domingos; 12/10 cai no domingo e não conta duas vezes.
        expect(dias()).toEqual(['27', '4']);
        const inss2025 = linhas().find((l) => l[1] === 'I.N.S.S.')[4];
        expect(inss2026).toBe('988,07');
        expect(inss2025).not.toBe(inss2026);
        expect(params()).toMatchObject({ anoRef: '2025' });
    });
});

describe('editar dias à mão', () => {
    it('valor editado vale no cálculo e entra no link; "usar calendário" desfaz', async () => {
        await abrir('?salarioBase=4000&he75=2&mesRef=10&anoRef=2026');
        await mudar('diasUteis', '20');
        expect(params()).toMatchObject({ diasUteis: '20' });
        expect($('diasUteis').classList.contains('is-manual')).toBe(true);

        $('usarCalendario').click();
        await espera(DEBOUNCE);
        expect(dias()).toEqual(['26', '5']);
        expect(params()).not.toHaveProperty('diasUteis');
    });

    it('dias úteis 0 não quebra e avisa', async () => {
        await abrir('?salarioBase=4000&he75=2&mesRef=10&anoRef=2026');
        await mudar('diasUteis', '0');
        expect($('avisos').textContent).toMatch(/Dias úteis igual a 0/);
        expect(linhas().some((l) => l[1] === 'DSR S/ HORAS EXTRAS')).toBe(false);
    });
});

describe('campos e recálculo', () => {
    it('digitar recalcula e atualiza o link', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        await mudar('salarioBase', '7.864,73');
        await mudar('bonificacao', '2500');
        await mudar('he75', '2');
        expect($('liquido').textContent).toBe('R$ 7.863,60');
        expect(params()).toMatchObject({ salarioBase: '7864.73', bonificacao: '2500', he75: '2' });
    });

    it('salário preenche os centavos ao digitar: 12345 → 123,45', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        // Digitação tecla a tecla.
        for (const parcial of ['1', '12', '123', '1234', '12345']) {
            $('salarioBase').value = parcial.length === 1 ? parcial : `${$('salarioBase').value}${parcial.at(-1)}`;
            $('salarioBase').dispatchEvent(new Event('input', { bubbles: true }));
        }
        expect($('salarioBase').value).toBe('123,45');
        await espera(DEBOUNCE);
        expect(params().salarioBase).toBe('123.45');

        // Backspace tira o último dígito.
        $('salarioBase').value = '123,4';
        $('salarioBase').dispatchEvent(new Event('input', { bubbles: true }));
        expect($('salarioBase').value).toBe('12,34');

        // Colar valor formatado mantém o valor.
        await mudar('salarioBase', '7.864,73');
        expect($('salarioBase').value).toBe('7.864,73');
        expect(params().salarioBase).toBe('7864.73');
    });

    it('salário do link aparece com centavos', async () => {
        await abrir('?salarioBase=4000&mesRef=10&anoRef=2026');
        expect($('salarioBase').value).toBe('4.000,00');
    });

    it('ordem: base, bônus, sobreaviso, horas extras, DSR, descontos', async () => {
        await abrir('?salarioBase=7000&bonificacao=250&he75=1&he100=1&heNoturna75=1&heNoturna100=1&sobreaviso=3&mesRef=10&anoRef=2026');
        expect(linhas().map((l) => l[1])).toEqual([
            'DIAS NORMAIS', 'BONUS - COMPETENCIAS', 'HORAS SOBREAVISO', 'HORAS EXTRAS 75%', 'HORAS EXTRAS 100%',
            'HORAS EXTRAS NOTURNAS 75%', 'HORAS EXTRAS NOTURNAS 100%', 'DSR S/ HORAS EXTRAS', 'I.N.S.S.', 'IMPOSTO DE RENDA',
        ]);
    });
});

describe('salário salvo no navegador', () => {
    it('digitar salva; ao abrir sem salário no link, preenche e calcula', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        await mudar('salarioBase', '7.864,73');
        expect(localStorage.getItem('calcSalario_salarioBase')).toBe('7864.73');

        await abrir('?bonificacao=2500&he75=2&mesRef=10&anoRef=2026');
        expect($('salarioBase').value).toBe('7.864,73');
        expect($('salarioSalvo').hidden).toBe(false);
        expect($('liquido').textContent).toBe('R$ 7.863,60');
        expect(params()).toMatchObject({ salarioBase: '7864.73' });
    });

    it('mantém o valor salvo pela versão anterior (mesma chave)', async () => {
        localStorage.setItem('calcSalario_salarioBase', '4000');
        await abrir('?mesRef=10&anoRef=2026');
        expect($('salarioBase').value).toBe('4.000,00');
    });

    it('salário do link tem prioridade e não apaga o salvo', async () => {
        localStorage.setItem('calcSalario_salarioBase', '4000');
        await abrir('?salarioBase=7864.73&mesRef=10&anoRef=2026');
        expect($('salarioBase').value).toBe('7.864,73');
        expect($('salarioSalvo').hidden).toBe(true);
        expect(localStorage.getItem('calcSalario_salarioBase')).toBe('4000');
    });

    it('editar esconde o aviso; apagar o campo apaga o salvo', async () => {
        localStorage.setItem('calcSalario_salarioBase', '4000');
        await abrir('?mesRef=10&anoRef=2026');
        await mudar('salarioBase', '5.000,00');
        expect($('salarioSalvo').hidden).toBe(true);
        expect(localStorage.getItem('calcSalario_salarioBase')).toBe('5000');
        await mudar('salarioBase', '');
        expect(localStorage.getItem('calcSalario_salarioBase')).toBeNull();
    });

    it('resetar apaga o salário salvo', async () => {
        localStorage.setItem('calcSalario_salarioBase', '4000');
        await abrir('?mesRef=10&anoRef=2026');
        $('resetar').click();
        expect(localStorage.getItem('calcSalario_salarioBase')).toBeNull();
        await abrir('?mesRef=10&anoRef=2026');
        expect($('salarioBase').value).toBe('');
    });
});

describe('salários com nome (L13, L17...) no campo Salário base', () => {
    const lista = (itens) => localStorage.setItem('calcSalario_salarios', JSON.stringify(itens));
    const opcoes = () => [...$('listaSalarios').querySelectorAll('.combo__option')].map((b) => b.textContent);
    const aberta = () => !$('salariosPopover').hidden;

    async function salvarComo(valor, nome) {
        await mudar('salarioBase', valor);
        $('salariosToggle').click();
        $('salvarSalarioAtual').click();
        $('novoSalarioNome').value = nome;
        $('confirmarSalvarSalario').click();
    }

    it('digitar o valor, salvar com nome e escolher depois na lista', async () => {
        await abrir('?bonificacao=2500&he75=2&mesRef=10&anoRef=2026');
        await salvarComo('7.864,73', 'L13');
        await salvarComo('10.000,00', 'L17');
        expect(aberta()).toBe(false);
        expect(JSON.parse(localStorage.getItem('calcSalario_salarios')))
            .toEqual([{ nome: 'L13', valor: '7864.73' }, { nome: 'L17', valor: '10000' }]);
        expect($('salarioTag').textContent).toBe('L17');

        $('salariosToggle').click();
        expect(aberta()).toBe(true);
        expect(opcoes()).toEqual(['L13R$ 7.864,73', 'L17R$ 10.000,00']);
        $('listaSalarios').querySelector('.combo__option').click();
        await espera(DEBOUNCE);
        expect(aberta()).toBe(false);
        expect($('salarioBase').value).toBe('7.864,73');
        expect($('salarioTag').textContent).toBe('L13');
        expect($('liquido').textContent).toBe('R$ 7.863,60');
        expect(params()).toMatchObject({ salarioBase: '7864.73' });
    });

    it('etiqueta mostra o nome quando o valor bate e some quando não bate', async () => {
        lista([{ nome: 'L13', valor: '5000' }]);
        await abrir('?salarioBase=5000&mesRef=10&anoRef=2026');
        expect($('salarioTag').hidden).toBe(false);
        expect($('salarioTag').textContent).toBe('L13');
        await mudar('salarioBase', '5.100,00');
        expect($('salarioTag').hidden).toBe(true);
        await mudar('salarioBase', '5.000,00');
        expect($('salarioTag').textContent).toBe('L13');
    });

    it('lista vazia mostra a dica; sem valor não dá para salvar', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        $('salariosToggle').click();
        expect($('listaSalariosVazia').hidden).toBe(false);
        expect($('salvarSalarioAtual').disabled).toBe(true);
    });

    it('nome vazio mostra erro e não salva', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        await salvarComo('5.000,00', '   ');
        expect($('salarioErro').hidden).toBe(false);
        expect($('salarioErro').textContent).toMatch(/nome/);
        expect(localStorage.getItem('calcSalario_salarios')).toBeNull();
    });

    it('mesmo nome atualiza o valor; × remove sem fechar a lista', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        await salvarComo('5.000,00', 'L13');
        await salvarComo('5.500,00', 'l13');
        $('salariosToggle').click();
        expect(opcoes()).toEqual(['l13R$ 5.500,00']);
        $('listaSalarios').querySelector('.combo__remove').click();
        expect(aberta()).toBe(true);
        expect(opcoes()).toEqual([]);
        expect(JSON.parse(localStorage.getItem('calcSalario_salarios'))).toEqual([]);
    });

    it('teclado: seta para baixo abre, Esc fecha e volta ao campo', async () => {
        lista([{ nome: 'L13', valor: '5000' }]);
        await abrir('?mesRef=10&anoRef=2026');
        $('salarioBase').focus();
        $('salarioBase').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(aberta()).toBe(true);
        expect(document.activeElement.classList.contains('combo__option')).toBe(true);
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(aberta()).toBe(false);
        expect(document.activeElement).toBe($('salarioBase'));
    });

    it('clique fora fecha a lista', async () => {
        lista([{ nome: 'L13', valor: '5000' }]);
        await abrir('?mesRef=10&anoRef=2026');
        $('salariosToggle').click();
        $('competencia').click();
        expect(aberta()).toBe(false);
    });

    it('resetar mantém a lista e tira a etiqueta', async () => {
        lista([{ nome: 'L13', valor: '5000' }]);
        await abrir('?salarioBase=5000&mesRef=10&anoRef=2026');
        $('resetar').click();
        expect($('salarioTag').hidden).toBe(true);
        $('salariosToggle').click();
        expect(opcoes()).toEqual(['L13R$ 5.000,00']);
    });

    it('nome com HTML aparece como texto', async () => {
        await abrir('?mesRef=10&anoRef=2026');
        await salvarComo('5.000,00', '<img src=x onerror=alert(1)>');
        expect($('listaSalarios').querySelector('img')).toBeNull();
        expect($('salarioTag').textContent).toBe('<img src=x onerror=alert(1)>');
    });
});

describe('botões', () => {
    it('copiar link copia a URL atual e mostra "Copiado!" por 2 s', async () => {
        await abrir('?salarioBase=4000&mesRef=10&anoRef=2026');
        $('copiarLink').click();
        await espera(10);
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(location.href);
        expect($('copiarLinkTexto').textContent).toBe('Copiado!');
        await espera(2050);
        expect($('copiarLinkTexto').textContent).toBe('Copiar link');
    });

    it('baixar PDF abre a impressão com o nome do arquivo', async () => {
        await abrir('?salarioBase=4000&mesRef=10&anoRef=2026');
        let tituloNaImpressao;
        window.print = vi.fn(() => { tituloNaImpressao = document.title; });
        $('baixarPdf').click();
        expect(window.print).toHaveBeenCalledOnce();
        expect(tituloNaImpressao).toBe('holerite-2026-10');
        expect($('printCompetencia').textContent).toBe('Outubro de 2026');
    });

    it('resetar limpa os campos, volta ao mês atual e limpa o link', async () => {
        await abrir('?salarioBase=4000&bonificacao=2500&he75=2&mesRef=3&anoRef=2025&diasUteis=10&diasDescanso=1');
        $('resetar').click();
        const hoje = new Date();
        expect($('salarioBase').value).toBe('');
        expect($('he75').value).toBe('');
        expect($('bonificacao').value).toBe('0');
        expect($('mesRef').value).toBe(String(hoje.getMonth() + 1));
        expect($('vazio').hidden).toBe(false);
        expect(params()).toEqual({ mesRef: String(hoje.getMonth() + 1), anoRef: String(hoje.getFullYear()) });
    });

    it('tema alterna e fica salvo', async () => {
        await abrir('?salarioBase=4000');
        $('themeToggle').click();
        expect(document.documentElement.dataset.theme).toBe('light');
        expect(localStorage.getItem('tema')).toBe('light');
        $('themeToggle').click();
        expect(document.documentElement.dataset.theme).toBeUndefined();
        expect(localStorage.getItem('tema')).toBe('dark');
    });
});
