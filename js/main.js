import { calcularFolha } from './core/folha.js';
import { calcularDias } from './core/calendario.js';
import { ANOS_DISPONIVEIS } from './core/tabelas/index.js';
import { formatBRL, toCents, normalizarDecimal, formatarEntradaMoeda, mascararMoeda } from './core/money.js';
import { CAMPOS, CAMPOS_DIAS, parseParams, toParams } from './ui/url-state.js';
import { MESES, toViewModel, descreverDias } from './ui/view-model.js';
import {
    carregarSalarios, salvarSalarios, adicionarSalario, removerSalario, encontrarPorValor,
} from './ui/salarios.js';

const $ = (id) => document.getElementById(id);

const estado = {
    diasManuais: { diasUteis: false, diasDescanso: false },
};

function debounce(fn, espera) {
    let t;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), espera);
    };
}

function el(tag, attrs = {}, texto) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (texto !== undefined) node.textContent = texto;
    return node;
}

/* ---------- Competência ---------- */

function preencherCompetencia(mes, ano) {
    const mesSel = $('mesRef');
    MESES.forEach((nome, i) => mesSel.append(el('option', { value: String(i + 1) }, nome)));
    mesSel.value = String(mes);

    const atual = new Date().getFullYear();
    const min = Math.min(...ANOS_DISPONIVEIS, atual, ano) - 1;
    const max = Math.max(...ANOS_DISPONIVEIS, atual, ano) + 1;
    const anoSel = $('anoRef');
    for (let a = max; a >= min; a--) {
        const semTabela = !ANOS_DISPONIVEIS.includes(a);
        anoSel.append(el('option', { value: String(a) }, semTabela ? `${a} (sem tabela)` : String(a)));
    }
    anoSel.value = String(ano);
}

function competencia() {
    return { mes: Number($('mesRef').value), ano: Number($('anoRef').value) };
}

/* ---------- Bonificação ---------- */

/** Links antigos podem trazer um valor que não está na lista: cria a opção. */
function garantirOpcaoBonificacao(valor) {
    const sel = $('bonificacao');
    const existe = [...sel.options].some((o) => toCents(o.value) === toCents(valor));
    if (!existe) sel.append(el('option', { value: valor }, `Personalizada (${formatBRL(toCents(valor))})`));
    const opcao = [...sel.options].find((o) => toCents(o.value) === toCents(valor));
    sel.value = opcao.value;
}

/* ---------- Dias ---------- */

function atualizarDias() {
    const { mes, ano } = competencia();
    const dias = calcularDias(mes, ano);
    if (!estado.diasManuais.diasUteis) $('diasUteis').value = String(dias.diasUteis);
    if (!estado.diasManuais.diasDescanso) $('diasDescanso').value = String(dias.diasDescanso);

    const manual = CAMPOS_DIAS.some((c) => estado.diasManuais[c]);
    $('diasInfo').textContent = manual
        ? `Valores manuais. Pelo calendário: ${dias.diasUteis} dias úteis e ${dias.diasDescanso} de descanso. ${descreverDias(dias, mes, ano)}`
        : descreverDias(dias, mes, ano);
    $('usarCalendario').hidden = !manual;
    for (const c of CAMPOS_DIAS) $(c).classList.toggle('is-manual', estado.diasManuais[c]);
}

/* ---------- Render ---------- */

/** Campos com máscara de moeda: a tela mostra "7.864,73", o cálculo e a URL recebem "7864.73". */
const CAMPOS_MOEDA = ['salarioBase'];

/* ---------- Salário salvo no navegador ---------- */

/** Mesma chave da versão anterior, para manter o valor de quem já usava. */
const CHAVE_SALARIO = 'calcSalario_salarioBase';

function lerSalarioSalvo() {
    try { return localStorage.getItem(CHAVE_SALARIO); } catch { return null; }
}

function salvarSalario() {
    const valor = normalizarDecimal($('salarioBase').value);
    try {
        if (valor) localStorage.setItem(CHAVE_SALARIO, valor);
        else localStorage.removeItem(CHAVE_SALARIO);
    } catch {
        // navegação privada ou armazenamento bloqueado: segue sem salvar
    }
    $('salarioSalvo').hidden = true;
}

function apagarSalarioSalvo() {
    try { localStorage.removeItem(CHAVE_SALARIO); } catch { /* sem armazenamento */ }
    $('salarioSalvo').hidden = true;
}

/* ---------- Salários com nome (L13, L17...) no campo Salário base ---------- */

function armazenamento() {
    try { return localStorage; } catch { return { getItem: () => null, setItem: () => {} }; }
}

/** Mostra o nome (ex.: "L13") dentro do campo quando o valor bate com um salvo. */
function sincronizarTagSalario() {
    const item = encontrarPorValor(estado.salarios, $('salarioBase').value);
    $('salarioTag').textContent = item ? item.nome : '';
    $('salarioTag').hidden = !item;
    $('salarioCombo').classList.toggle('has-tag', Boolean(item));
    for (const li of $('listaSalarios').children) {
        li.classList.toggle('is-selected', Boolean(item) && li.dataset.nome === item.nome);
    }
}

function renderizarSalarios() {
    $('listaSalarios').replaceChildren(...estado.salarios.map((s) => {
        const li = el('li', { class: 'combo__item' });
        li.dataset.nome = s.nome;
        const escolher = el('button', { type: 'button', class: 'combo__option' });
        escolher.append(
            el('span', { class: 'combo__nome' }, s.nome),
            el('span', { class: 'combo__valor' }, formatBRL(toCents(s.valor))),
        );
        escolher.addEventListener('click', () => escolherSalario(s));
        const remover = el('button', { type: 'button', class: 'combo__remove', 'aria-label': `Remover ${s.nome}` }, '×');
        remover.addEventListener('click', () => {
            estado.salarios = removerSalario(estado.salarios, s.nome);
            salvarSalarios(armazenamento(), estado.salarios);
            renderizarSalarios();
            mostrarToast(`${s.nome} removido`);
            focarPrimeiraOpcao();
        });
        li.append(escolher, remover);
        return li;
    }));
    $('listaSalariosVazia').hidden = estado.salarios.length > 0;
    sincronizarTagSalario();
}

function atualizarBotaoSalvar() {
    $('salvarSalarioAtual').disabled = !normalizarDecimal($('salarioBase').value);
}

function abrirListaSalarios() {
    $('salariosPopover').hidden = false;
    $('salariosToggle').setAttribute('aria-expanded', 'true');
    atualizarBotaoSalvar();
}

function fecharListaSalarios({ focarCampo = false } = {}) {
    if ($('salariosPopover').hidden) return;
    $('salariosPopover').hidden = true;
    $('salariosToggle').setAttribute('aria-expanded', 'false');
    $('salvarSalarioForm').hidden = true;
    $('salvarSalarioAtual').hidden = false;
    $('salarioErro').hidden = true;
    if (focarCampo) $('salarioBase').focus();
}

function focarPrimeiraOpcao() {
    const primeira = $('listaSalarios').querySelector('.combo__option');
    (primeira ?? $('salvarSalarioAtual')).focus();
}

function escolherSalario(item) {
    $('salarioBase').value = formatarEntradaMoeda(item.valor);
    salvarSalario();
    sincronizarTagSalario();
    fecharListaSalarios({ focarCampo: true });
    estado.recalcular();
}

function mostrarFormSalvar() {
    $('salvarSalarioAtual').hidden = true;
    $('salvarSalarioForm').hidden = false;
    $('salarioErro').hidden = true;
    const atual = encontrarPorValor(estado.salarios, $('salarioBase').value);
    $('novoSalarioNome').value = atual ? atual.nome : '';
    $('novoSalarioNome').focus();
}

function confirmarSalvarSalario() {
    const r = adicionarSalario(estado.salarios, $('novoSalarioNome').value, $('salarioBase').value);
    if (r.erro) {
        $('salarioErro').textContent = r.erro;
        $('salarioErro').hidden = false;
        return;
    }
    estado.salarios = r.lista;
    if (!salvarSalarios(armazenamento(), estado.salarios)) {
        mostrarToast('Não foi possível salvar neste navegador.');
    }
    renderizarSalarios();
    mostrarToast(r.atualizado ? 'Salário atualizado' : 'Salário salvo');
    fecharListaSalarios({ focarCampo: true });
}

function iniciarSalarios() {
    estado.salarios = carregarSalarios(armazenamento());
    renderizarSalarios();

    $('salariosToggle').addEventListener('click', () => {
        if ($('salariosPopover').hidden) {
            abrirListaSalarios();
            focarPrimeiraOpcao();
        } else {
            fecharListaSalarios({ focarCampo: true });
        }
    });

    // Seta para baixo no campo abre a lista.
    $('salarioBase').addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            abrirListaSalarios();
            focarPrimeiraOpcao();
        }
    });

    // Setas navegam entre as opções; Esc fecha.
    $('salariosPopover').addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            fecharListaSalarios({ focarCampo: true });
            return;
        }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const itens = [...$('salariosPopover').querySelectorAll('.combo__option, .combo__add:not([hidden])')];
        const i = itens.indexOf(document.activeElement);
        if (i === -1) return;
        e.preventDefault();
        const proximo = e.key === 'ArrowDown' ? Math.min(i + 1, itens.length - 1) : i - 1;
        if (proximo < 0) $('salarioBase').focus();
        else itens[proximo].focus();
    });

    $('salvarSalarioAtual').addEventListener('click', mostrarFormSalvar);
    $('confirmarSalvarSalario').addEventListener('click', confirmarSalvarSalario);
    $('novoSalarioNome').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            confirmarSalvarSalario();
        }
    });

    // Clique fora fecha a lista.
    // composedPath: o "×" some da tela ao remover, mas o clique foi dentro.
    document.addEventListener('click', (e) => {
        if (!e.composedPath().includes($('salarioCombo'))) fecharListaSalarios();
    });
}


function lerFormulario() {
    const valores = Object.fromEntries(CAMPOS.map((c) => [
        c,
        CAMPOS_MOEDA.includes(c) ? normalizarDecimal($(c).value) : $(c).value,
    ]));
    const { mes, ano } = competencia();
    return { valores, mesRef: mes, anoRef: ano };
}

function renderizar() {
    const { valores, mesRef, anoRef } = lerFormulario();
    const folha = calcularFolha({ ...valores, mesRef, anoRef });
    const vm = toViewModel(folha);

    $('competencia').textContent = vm.titulo;

    const avisos = $('avisos');
    avisos.replaceChildren(...[...estado.avisosUrl, ...vm.avisos].map((a) => el('li', { class: 'alert' }, a)));

    const vazio = folha.rubricas.length === 0;
    $('vazio').hidden = !vazio;
    $('holerite').hidden = vazio;
    $('baixarPdf').disabled = vazio;
    estado.temResultado = !vazio;
    atualizarBarraMobile();
    $('printCompetencia').textContent = vm.titulo;
    $('printData').textContent = new Date().toLocaleDateString('pt-BR');
    estado.competenciaArquivo = `${anoRef}-${String(mesRef).padStart(2, '0')}`;
    if (vazio) return;

    $('linhas').replaceChildren(...vm.linhas.map((l) => {
        const tr = el('tr');
        tr.append(
            el('td', { class: 'col-codigo' }, l.codigo || '—'),
            el('th', { scope: 'row' }, l.descricao),
            el('td', { class: 'num' }, l.referencia),
            el('td', { class: 'num' }, l.vencimento),
            el('td', { class: 'num num--desconto' }, l.desconto),
        );
        return tr;
    }));
    $('totalVencimentos').textContent = vm.totalVencimentos;
    $('totalDescontos').textContent = vm.totalDescontos;

    $('liquido').textContent = vm.kpis.liquido;
    $('mobileNetValor').textContent = vm.kpis.liquido;

    $('rodape').replaceChildren(...vm.rodape.map((r) => {
        const div = el('div', { class: 'footer-grid__item' });
        div.append(el('dt', {}, r.rotulo), el('dd', {}, r.valor));
        return div;
    }));

    $('detalhes').replaceChildren(...vm.detalhes.map((d) => {
        const div = el('div', { class: 'details__item' });
        const dd = el('dd');
        dd.append(el('span', { class: 'details__formula' }, d.formula), el('strong', {}, d.resultado));
        div.append(el('dt', {}, d.titulo), dd);
        return div;
    }));
}

/* ---------- URL e compartilhamento ---------- */

function atualizarUrl() {
    const qs = toParams({ ...lerFormulario(), diasManuais: estado.diasManuais });
    const url = `${location.pathname}?${qs}${location.hash}`;
    try {
        history.replaceState(null, '', url);
    } catch {
        // Alguns ambientes (file://) não permitem; o cálculo segue funcionando.
    }
}

let toastTimer;
function mostrarToast(texto) {
    const toast = $('toast');
    toast.textContent = texto;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2500);
}

let copiadoTimer;
/** Feedback no próprio botão: ícone de check e "Copiado!" por 2 segundos. */
function marcarCopiado() {
    const botao = $('copiarLink');
    botao.classList.add('is-success');
    $('copiarLinkTexto').textContent = 'Copiado!';
    clearTimeout(copiadoTimer);
    copiadoTimer = setTimeout(() => {
        botao.classList.remove('is-success');
        $('copiarLinkTexto').textContent = 'Copiar link';
    }, 2000);
}

async function copiarLink() {
    atualizarUrl();
    const url = location.href;
    try {
        await navigator.clipboard.writeText(url);
        marcarCopiado();
    } catch {
        const area = el('textarea', { readonly: '', class: 'sr-only' });
        area.value = url;
        document.body.append(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (ok) marcarCopiado();
        else mostrarToast('Não foi possível copiar. Copie o endereço da barra do navegador.');
    }
}

/* ---------- Tema ---------- */

/** Padrão é o escuro (Dark Pro); claro quando escolhido ou quando o sistema é claro. */
function temaAtual() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function atualizarBotaoTema() {
    const claro = temaAtual() === 'light';
    $('themeToggle').setAttribute('aria-pressed', String(claro));
    $('themeToggle').setAttribute('aria-label', claro ? 'Usar tema escuro' : 'Usar tema claro');
}

function alternarTema() {
    const novo = temaAtual() === 'light' ? 'dark' : 'light';
    if (novo === 'light') document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('tema', novo); } catch { /* sem persistência */ }
    atualizarBotaoTema();
}

/* ---------- Baixar PDF e resetar ---------- */

/**
 * Abre a impressão com o layout de holerite (css @media print).
 * O título da página vira o nome sugerido do arquivo PDF.
 */
function baixarPdf() {
    $('printData').textContent = new Date().toLocaleDateString('pt-BR');
    const tituloOriginal = document.title;
    document.title = `holerite-${estado.competenciaArquivo}`;
    const restaurar = () => {
        document.title = tituloOriginal;
        window.removeEventListener('afterprint', restaurar);
    };
    window.addEventListener('afterprint', restaurar);
    window.print();
    // Navegadores que não disparam afterprint.
    setTimeout(restaurar, 1000);
}

function resetar() {
    for (const campo of ['salarioBase', 'he75', 'he100', 'heNoturna75', 'heNoturna100', 'sobreaviso']) {
        $(campo).value = '';
    }
    $('bonificacao').value = '0';
    const hoje = new Date();
    $('mesRef').value = String(hoje.getMonth() + 1);
    $('anoRef').value = String(hoje.getFullYear());
    estado.diasManuais = { diasUteis: false, diasDescanso: false };
    estado.avisosUrl = [];
    apagarSalarioSalvo();
    // A lista de salários com nome é mantida; só some a etiqueta do campo.
    sincronizarTagSalario();
    fecharListaSalarios();
    atualizarDias();
    renderizar();
    atualizarUrl();
    mostrarToast('Campos limpos');
    $('salarioBase').focus();
}

/* ---------- Barra do líquido no celular ---------- */

function atualizarBarraMobile() {
    const mostrar = Boolean(estado.temResultado) && !estado.kpisVisiveis;
    $('mobileNet').hidden = !mostrar;
    document.body.classList.toggle('has-mobile-net', Boolean(estado.temResultado));
}

function observarKpis() {
    estado.kpisVisiveis = false;
    if (typeof IntersectionObserver !== 'function') return;
    const observer = new IntersectionObserver((entradas) => {
        estado.kpisVisiveis = entradas.some((e) => e.isIntersecting);
        atualizarBarraMobile();
    }, { threshold: 0.2 });
    observer.observe(document.querySelector('.net'));
    $('mobileNet').addEventListener('click', () => {
        $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
        $('resultado').focus({ preventScroll: true });
    });
}

/* ---------- Inicialização ---------- */

function init() {
    const inicial = parseParams(location.search);
    estado.diasManuais = { ...inicial.diasManuais };
    estado.avisosUrl = inicial.ignorados.length
        ? [`Parâmetros inválidos no link foram ignorados: ${inicial.ignorados.join(', ')}.`]
        : [];

    preencherCompetencia(inicial.mesRef, inicial.anoRef);
    for (const [campo, valor] of Object.entries(inicial.valores)) {
        if (campo === 'bonificacao') garantirOpcaoBonificacao(valor);
        else if (CAMPOS_MOEDA.includes(campo)) $(campo).value = formatarEntradaMoeda(valor);
        else $(campo).value = valor;
    }

    // Sem salário no link: usa o salvo neste navegador.
    if (!('salarioBase' in inicial.valores)) {
        const salvo = lerSalarioSalvo();
        if (salvo) {
            $('salarioBase').value = formatarEntradaMoeda(salvo);
            $('salarioSalvo').hidden = false;
        }
    }
    atualizarDias();

    // Máscara de moeda ao digitar: os dois últimos dígitos são os centavos
    // ("12345" → "123,45"). Roda antes do recálculo do formulário.
    for (const campo of CAMPOS_MOEDA) {
        $(campo).addEventListener('input', () => {
            const campoEl = $(campo);
            campoEl.value = mascararMoeda(campoEl.value);
            const fim = campoEl.value.length;
            try { campoEl.setSelectionRange(fim, fim); } catch { /* campo sem seleção */ }
        });
    }

    const recalcular = debounce(() => {
        renderizar();
        atualizarUrl();
    }, 150);

    $('form').addEventListener('input', (evento) => {
        const id = evento.target.id;
        // O nome do salário (lista) não muda o cálculo.
        if (id === 'novoSalarioNome') return;
        if (id === 'salarioBase') {
            salvarSalario();
            sincronizarTagSalario();
            atualizarBotaoSalvar();
        }
        if (CAMPOS_DIAS.includes(id)) {
            estado.diasManuais[id] = true;
            atualizarDias();
        }
        if (id === 'mesRef' || id === 'anoRef') {
            // Nova competência: os dias voltam a vir do calendário,
            // mesmo que tenham vindo do link ou sido editados.
            estado.diasManuais = { diasUteis: false, diasDescanso: false };
            atualizarDias();
        }
        recalcular();
    });
    $('form').addEventListener('submit', (evento) => evento.preventDefault());

    $('usarCalendario').addEventListener('click', () => {
        estado.diasManuais = { diasUteis: false, diasDescanso: false };
        atualizarDias();
        recalcular();
        $('diasUteis').focus();
    });

    $('copiarLink').addEventListener('click', copiarLink);
    $('baixarPdf').addEventListener('click', baixarPdf);
    $('resetar').addEventListener('click', resetar);
    estado.recalcular = recalcular;
    iniciarSalarios();
    $('themeToggle').addEventListener('click', alternarTema);
    atualizarBotaoTema();
    observarKpis();

    renderizar();
    atualizarUrl();
}

init();
