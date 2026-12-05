// Aplica o tema antes da pintura, para não piscar.
// Padrão: escuro. Claro se o usuário escolheu, ou se o sistema está claro e não há escolha salva.
(function () {
    var tema = null;
    try { tema = localStorage.getItem('tema'); } catch (e) { /* sem localStorage */ }
    if (tema !== 'light' && tema !== 'dark') {
        tema = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    if (tema === 'light') document.documentElement.setAttribute('data-theme', 'light');
})();
