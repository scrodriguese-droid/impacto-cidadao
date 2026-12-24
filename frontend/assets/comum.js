/* ====================================================================== *
 *  ImpactoCidadão — utilidades e layout compartilhados pelas páginas.
 *  Texto vindo do servidor deve SEMPRE passar por esc() antes de ir ao HTML.
 * ====================================================================== */
const API = location.protocol.startsWith('http') ? '' : 'http://localhost:8000';

/* ---------- utilidades ---------- */
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const urlSegura = (u) => (/^https?:\/\//i.test(u || '') ? u : '#');
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtData = (iso) => { if (!iso) return ''; const d = new Date(iso.slice(0, 10) + 'T00:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); };
const fmtDataHora = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* navegação privada */ } };
const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (_) { return padrao; } };

async function api(caminho, opcoes) {
    const resp = await fetch(API + caminho, opcoes);
    if (!resp.ok) {
        let detalhe = '';
        try { const j = await resp.json(); detalhe = typeof j.detail === 'string' ? j.detail : ''; } catch (_) { /* sem corpo */ }
        throw new Error(detalhe || `Erro ${resp.status}`);
    }
    return resp.json();
}
const mensagemErro = (e) => `<div class="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-sm"><i class="fa-solid fa-circle-exclamation mr-2" aria-hidden="true"></i>${esc(e.message || e)} <span class="block text-xs mt-1 opacity-80">Verifique se o servidor está no ar (uvicorn) e tente novamente.</span></div>`;

/* ---------- preferências do usuário (perfil, cidade…), iguais em todas as páginas ---------- */
const lerPrefs = () => ler('ic_prefs', {});
function salvarPrefsParciais(parcial) { guardar('ic_prefs', { ...lerPrefs(), ...parcial }); }

/* ---------- tema claro/escuro (aplicado antes de desenhar, para não piscar) ---------- */
(function iniciarTema() {
    const salvo = ler('ic_tema', null);
    const escuro = salvo ? salvo === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', escuro);
})();

/* ---------- cabeçalho e rodapé ---------- */
// Planos de governo (comparar planos e análise do editor) só fazem sentido em época de eleição. Fora dela ficam fora do menu
// (as páginas continuam existindo, só não são oferecidas). Na próxima campanha, troque para `true`.
const PLANOS_VISIVEIS = false;
// Ordem pensada para quem está aprendendo aos poucos: primeiro quem faz o quê e como o poder se divide; depois o contexto
// (história e democracia); depois os partidos; só então acompanhar o governo hoje, as leis e, por fim, o dinheiro público.
const NAVEGACAO = [
    { id: 'inicio', paginas: ['inicio'], href: 'index.html', icone: 'fa-house', rotulo: 'Início' },
    { id: 'quem', paginas: ['servicos', 'quem'], href: 'servicos.html', icone: 'fa-magnifying-glass-location', rotulo: 'Quem resolve o quê?' },
    { id: 'poderes', paginas: ['executivo', 'bancadas', 'judiciario', 'controle'], href: 'poderes.html', icone: 'fa-building-columns', rotulo: 'Conheça os três poderes' },
    { id: 'historia', paginas: ['historia'], href: 'historia.html', icone: 'fa-timeline', rotulo: 'História política do Brasil' },
    { id: 'democracia', paginas: ['democracia'], href: 'democracia.html', icone: 'fa-check-to-slot', rotulo: 'Democracia' },
    { id: 'planos', paginas: ['planos', 'analise-planos', 'resultados', 'partidos'], href: PLANOS_VISIVEIS ? 'planos.html' : 'resultados.html', icone: 'fa-flag', rotulo: 'Partidos e cadeiras' },
    { id: 'de-olho', paginas: ['de-olho'], href: 'de-olho-no-governo.html', icone: 'fa-eye', rotulo: 'De olho no governo' },
    { id: 'politicas', paginas: ['politicas'], href: 'politicas.html', icone: 'fa-landmark', rotulo: 'Políticas públicas' },
    { id: 'orcamento', paginas: ['economia', 'fiscal', 'orcamento', 'tesouro', 'guia-tributos', 'tributos', 'simuladores', 'macro', 'divida-historico', 'financiamento', 'divida-risco', 'radar-fiscal', 'ciclo', 'emendas', 'quem-decide'], href: 'economia.html', icone: 'fa-coins', rotulo: 'Orçamento e contas públicas' },
];
const NAV_GLOSSARIO = { id: 'glossario', paginas: ['glossario'], href: 'glossario.html', icone: 'fa-book', rotulo: 'Glossário' };
// Subnavegação: cada área do menu tem telas focadas, escolhidas por abas no topo da página.
const SUBNAVEGACAO = {
    quem: [
        { id: 'servicos', href: 'servicos.html', rotulo: 'Guia de serviços' },
        { id: 'quem', href: 'quem-resolve.html', rotulo: 'Buscador e mapa' },
    ],
    poderes: [
        { id: 'executivo', href: 'poderes.html', rotulo: 'Executivo' },
        { id: 'bancadas', href: 'bancadas.html', rotulo: 'Legislativo' },
        { id: 'judiciario', href: 'poderes.html?aba=judiciario', rotulo: 'Judiciário' },
        { id: 'controle', href: 'poderes.html?aba=controle', rotulo: 'Fiscalização e defesa' },
    ],
    planos: [
        { id: 'planos', href: 'planos.html', rotulo: 'Comparar planos' },
        { id: 'analise-planos', href: 'analise-planos.html', rotulo: 'Análise do editor' },
        { id: 'resultados', href: 'resultados.html', rotulo: 'Resultados das eleições' },
        { id: 'partidos', href: 'partidos.html', rotulo: 'Evolução e afinidade dos partidos' },
    ],
    orcamento: [
        { id: 'economia', href: 'economia.html', rotulo: 'De onde vem e vai' },
        { id: 'orcamento', href: 'orcamento.html', rotulo: 'Ciclo e leis' },
        { id: 'fiscal', href: 'economia.html?aba=fiscal', rotulo: 'Saúde fiscal' },
        { id: 'guia-tributos', href: 'guia-tributos.html', rotulo: 'Guia de tributos' },
        { id: 'tesouro', href: 'tesourometro.html', rotulo: 'Tesourômetro' },
    ],
};
// Telas de aprofundamento da mesma área: ficam numa linha secundária e acendem a aba a que pertencem.
const APROFUNDAR = {
    orcamento: [
        { id: 'quem-decide', pai: 'orcamento', href: 'quem-decide.html', rotulo: 'Quem decide o orçamento' },
        { id: 'emendas', pai: 'orcamento', href: 'emendas.html', rotulo: 'Emendas na sua cidade' },
        { id: 'tributos', pai: 'economia', href: 'tributos.html', rotulo: 'Inventário de tributos' },
        { id: 'simuladores', pai: 'economia', href: 'simuladores.html', rotulo: 'Simuladores de IR e MEI' },
        { id: 'radar-fiscal', pai: 'fiscal', href: 'radar-fiscal.html', rotulo: 'Radar do ajuste fiscal' },
        { id: 'macro', pai: 'fiscal', href: 'macro.html', rotulo: 'Indicadores' },
        { id: 'divida-historico', pai: 'fiscal', href: 'divida-historico.html', rotulo: 'História da dívida' },
        { id: 'financiamento', pai: 'fiscal', href: 'financiamento.html', rotulo: 'Dívida e títulos' },
        { id: 'divida-risco', pai: 'fiscal', href: 'divida-risco.html', rotulo: 'Dissecando a dívida' },
        { id: 'ciclo', pai: 'fiscal', href: 'ciclo.html', rotulo: 'Ciclo econômico' },
    ],
};

/* ---------- Voltar e posição da página ----------
   1) Botão "Voltar" no topo de toda página (menos o início): volta à tela de onde o leitor veio, se for do próprio
      site; senão, à tela "mãe" (a aba da área, ou o início).
   2) Ao voltar (botão do site ou do navegador), a página reabre no ponto em que o leitor estava, e não no topo.
      Guardamos a rolagem de cada endereço na sessão; como muitas telas montam o conteúdo depois de carregar,
      esperamos a página ficar alta o bastante antes de rolar. */
function ligarVoltar(paginaAtual) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const chave = 'ic-rolagem:' + location.pathname + location.search;
    const guardar = () => { try { sessionStorage.setItem(chave, String(Math.round(window.scrollY))); } catch (_) { /* sem sessionStorage, volta ao topo */ } };
    addEventListener('pagehide', guardar);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardar(); });
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[href]')) guardar(); }, true);

    // reabre no ponto guardado, quando se chega por "voltar/avançar" ou pelo botão do site
    let alvo = 0;
    try {
        const nav = performance.getEntriesByType('navigation')[0];
        const veioDeVoltar = (nav && nav.type === 'back_forward') || sessionStorage.getItem('ic-voltando') === location.pathname + location.search;
        sessionStorage.removeItem('ic-voltando');
        if (veioDeVoltar && !location.hash) alvo = Number(sessionStorage.getItem(chave)) || 0;
    } catch (_) { alvo = 0; }
    if (alvo > 0) {
        let feito = false;
        const parar = () => { feito = true; };
        for (const ev of ['wheel', 'touchstart', 'keydown', 'mousedown']) addEventListener(ev, parar, { once: true, passive: true });
        const inicio = Date.now();
        const tentar = () => {
            if (feito) return;
            const alturaOk = document.documentElement.scrollHeight >= alvo + innerHeight - 4;
            if (alturaOk) { scrollTo({ top: alvo, behavior: 'instant' }); if (Math.abs(window.scrollY - alvo) < 3 && Date.now() - inicio > 600) return; }
            if (Date.now() - inicio < 8000) setTimeout(tentar, 150);
        };
        tentar();
    }

    if (paginaAtual === 'inicio') return;
    const principal = document.querySelector('main');
    if (!principal || document.getElementById('voltar')) return;
    let mae = 'index.html';
    for (const lista of Object.values(APROFUNDAR)) {
        const item = lista.find((x) => x.id === paginaAtual);
        if (item) mae = (SUBNAVEGACAO.orcamento.find((s) => s.id === item.pai) || {}).href || mae;
    }
    const botao = document.createElement('a');
    botao.id = 'voltar'; botao.href = mae;
    botao.className = 'inline-flex items-center gap-2 text-sm font-bold underline';
    botao.style.cssText = 'margin-bottom:.25rem';
    botao.innerHTML = '<span aria-hidden="true">←</span> Voltar';
    botao.addEventListener('click', (e) => {
        try {
            if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
                const r = new URL(document.referrer);
                sessionStorage.setItem('ic-voltando', r.pathname + r.search);
                e.preventDefault(); history.back();
            }
        } catch (_) { /* segue o link da tela mãe */ }
    });
    principal.insertBefore(botao, principal.firstChild);
}

/* índice "Nesta página" montado com os títulos visíveis (h2 e os do Radar): só em telas com 3 seções ou mais e sem índice próprio.
   O conteúdo chega depois e muda com abas e esferas, por isso é refeito quando o <main> muda. */
function ligarIndiceAuto() {
    const principal = document.querySelector('main');
    if (!principal) return;
    let nav = null, assinatura = '';
    const titulos = () => [...principal.querySelectorAll('h2:not(.sr-only), h3.bolso-titulo')].filter((h) => h.checkVisibility());
    // nome curto: o rótulo acima do título, quando há; senão o título até os dois-pontos
    const rotulo = (h) => {
        const acima = h.previousElementSibling;
        const curto = acima && acima.tagName === 'P' ? acima.textContent.trim() : '';
        return curto && curto.length <= 24 ? curto : h.textContent.split(/:| — /)[0].replace(/\s+\?$/, '').trim();
    };
    const montar = () => {
        const lista = principal.querySelector('.indice:not(.indice-auto)') ? [] : titulos();
        let ancora = lista.length >= 3 ? lista[0] : null;
        while (ancora && ancora.parentElement !== principal) ancora = ancora.parentElement;
        const nomes = ancora ? lista.map(rotulo) : [];
        const nova = nomes.join('|');
        if (nova === assinatura && (!ancora || (nav && nav.nextElementSibling === ancora))) return;
        assinatura = nova;
        if (nav) nav.remove();
        nav = null;
        if (!ancora) return;
        nav = document.createElement('nav');
        nav.className = 'indice indice-auto';
        nav.setAttribute('aria-label', 'Nesta página');
        nav.innerHTML = '<span class="indice-rotulo">Nesta página</span>' + nomes.map((n, i) => `<button type="button" data-secao="${i}">${esc(n)}</button>`).join('');
        nav.addEventListener('click', (e) => {
            const botao = e.target.closest('[data-secao]');
            const alvo = botao && titulos()[Number(botao.dataset.secao)];
            if (!alvo) return;
            // o índice pode quebrar em duas linhas: a folga acompanha a altura dele
            alvo.style.scrollMarginTop = `${nav.offsetHeight + (parseFloat(getComputedStyle(nav).top) || 0) + 12}px`;
            alvo.scrollIntoView();
            alvo.tabIndex = -1;
            alvo.focus({ preventScroll: true });
        });
        principal.insertBefore(nav, ancora);
    };
    const depois = debounce(montar, 200);
    new MutationObserver(depois).observe(principal, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style', 'open'] });
    depois();
}

function renderLayout(paginaAtual) {
    ligarVoltar(paginaAtual);
    // área do orçamento: título menor e seções em faixa preta (estilo em brutalista.css)
    if (NAVEGACAO.some((n) => n.id === 'orcamento' && n.paginas.includes(paginaAtual))) {
        document.body.classList.add('area-orcamento');
        if (paginaAtual !== 'orcamento') ligarIndiceAuto(); // o ciclo e as regras já têm índice próprio
    }
    // post-its do editor (conta de editor, notas coladas nas páginas): assets/postit.js
    window.__PAGINA = paginaAtual;
    if (!document.querySelector('script[data-postit]')) {
        const sc = Object.assign(document.createElement('script'), { src: 'assets/postit.js' });
        sc.dataset.postit = '1';
        document.body.append(sc);
    }
    // coluna de opinião (aba lateral com comentários, do mais recente ao mais antigo): assets/coluna.js
    if (!document.querySelector('script[data-coluna]')) {
        const sc = Object.assign(document.createElement('script'), { src: 'assets/coluna.js' });
        sc.dataset.coluna = '1';
        document.body.append(sc);
    }
    // termos do glossário no texto (negrito + explicação ao passar o cursor): assets/glossario-auto.js
    if (!document.querySelector('script[data-glossario-auto]')) {
        const sc = Object.assign(document.createElement('script'), { src: 'assets/glossario-auto.js' });
        sc.dataset.glossarioAuto = '1';
        document.body.append(sc);
    }
    // PWA: permite instalar o site como app (celular e computador) e abrir offline o que já foi visto. Arquivos: manifest.webmanifest e sw.js
    if (!document.querySelector('link[rel="manifest"]')) {
        document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#A92823">');
    }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('sw.js').catch(() => { /* sem service worker o site funciona normalmente */ });
    }
    if (!document.querySelector('link[rel="icon"]')) {
        // Logo = ícone "user-group" do Lucide. SVG (nítido em qualquer tamanho) + PNG de reserva;
        // apple-touch-icon para quem salva o site na tela inicial do celular. Arquivos: scripts/gerar_icones.py
        for (const [rel, tipo, tamanhos, href] of [
            ['icon', 'image/png', '64x64', 'assets/favicon.png'],
            ['icon', 'image/svg+xml', 'any', 'assets/logo-icone.svg'],
            ['apple-touch-icon', '', '256x256', 'assets/logo-icone.png'],
        ]) {
            const ic = document.createElement('link');
            ic.rel = rel; if (tipo) ic.type = tipo; ic.sizes = tamanhos; ic.href = href;
            document.head.appendChild(ic);
        }
    }
    const cab = $('cabecalho');
    if (cab) {
        // Logo: ícone "user-group" do Lucide (ISC, https://lucide.dev/icons/user-group) em quadrado vermelho,
        // ao lado do nome (IM preto · PACTO vermelho · CIDADÃO preto), régua e linha técnica.
        const ICONE_MARCA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M17 21v-1a2 2 0 00-2-2H9a2 2 0 00-2 2v1"/><path d="M19 10h1a2 2 0 012 2v1"/><path d="M5 10H4a2 2 0 00-2 2v1"/><circle cx="12" cy="11" r="3"/><circle cx="18" cy="4" r="2"/><circle cx="6" cy="4" r="2"/></svg>`;
        const marca = `<span class="marca-nome block min-w-0">
                    <span class="marca-topo">
                        <span class="marca-icone" aria-hidden="true">${ICONE_MARCA}</span>
                        <span class="marca-titulo block"><span class="marca-im">Im</span><span class="marca-pacto">pacto</span><br>Cidadão</span>
                    </span>
                    <span class="marca-regua block" aria-hidden="true"></span>
                    <span class="marca-linha block">Civic tech // Transparência acessível <span class="marca-ano">✦ 2026</span></span>
                </span>`;
        const marcaMovel = `<span class="marca-movel"><span class="marca-icone marca-icone--pequeno" aria-hidden="true">${ICONE_MARCA}</span><span><span class="marca-im">Im</span><span class="marca-pacto">pacto</span>Cidadão</span></span>`;
        const atual = (n) => n.paginas.includes(paginaAtual);
        const linkMenu = (n) => `<a href="${n.href}" ${atual(n) ? 'aria-current="page"' : ''}
                    class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${atual(n) ? 'bg-slate-100 dark:bg-slate-800 text-brand-700 dark:text-brand-400' : 'text-slate-700 dark:text-slate-300'}">
                    <i class="fa-solid ${n.icone} w-5 text-center ${atual(n) ? '' : 'text-slate-400'}" aria-hidden="true"></i><span>${n.rotulo}</span></a>`;
        const itens = NAVEGACAO.map(linkMenu).join('');
        cab.outerHTML = `<header class="lg:hidden sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-sm">
    <div class="flex items-center justify-between h-16 px-4">
        <a href="index.html" class="flex items-center gap-3 min-w-0" aria-label="ImpactoCidadão — início">${marcaMovel}</a>
        <div class="flex items-center gap-1">
            <button id="btnTemaMovel" type="button" class="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl" aria-label="Alternar tema claro/escuro">
                <i class="fa-solid fa-moon dark:hidden text-lg" aria-hidden="true"></i><i class="fa-solid fa-sun hidden dark:block text-amber-400 text-lg" aria-hidden="true"></i></button>
            <button id="btnMenu" type="button" class="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl" aria-label="Abrir menu" aria-expanded="false" aria-controls="menuLateral">
                <i class="fa-solid fa-bars text-lg" aria-hidden="true"></i></button>
        </div>
    </div>
</header>
<div id="menuFundo" class="hidden lg:hidden fixed inset-0 z-40 bg-black/50" aria-hidden="true"></div>
<aside id="menuLateral" class="fixed inset-y-0 left-0 z-50 w-64 -translate-x-full lg:translate-x-0 transition-transform duration-200 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-lg lg:shadow-none">
    <a href="index.html" class="marca-bloco hidden lg:block px-5 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800 shrink-0" aria-label="ImpactoCidadão — início">${marca}</a>
    <div class="lg:hidden flex items-center justify-between px-4 h-16 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <span class="font-bold">Menu</span>
        <button id="btnFecharMenu" type="button" class="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl" aria-label="Fechar menu"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </div>
    <nav class="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Seções">${itens}</nav>
    <div class="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0 space-y-1">
        ${linkMenu(NAV_GLOSSARIO)}
        <button id="btnTema" type="button" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Alternar tema claro/escuro">
            <i class="fa-solid fa-moon dark:hidden w-5 text-center" aria-hidden="true"></i><i class="fa-solid fa-sun hidden dark:block text-amber-400 w-5 text-center" aria-hidden="true"></i>
            <span>Tema claro/escuro</span></button>
        <button id="btnRecolherMenu" type="button" class="hidden lg:flex w-full items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Recolher menu lateral" aria-controls="menuLateral" aria-expanded="true">
            <i class="fa-solid fa-angles-left w-5 text-center" aria-hidden="true"></i><span>Recolher menu</span></button>
    </div>
</aside>
<button id="btnExpandirMenu" type="button" class="hidden fixed top-3 left-3 z-50 w-11 h-11 items-center justify-center bg-white dark:bg-slate-900 border-2 border-slate-900 dark:border-slate-200 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Abrir menu lateral" aria-controls="menuLateral" aria-expanded="false" title="Abrir menu">
    <i class="fa-solid fa-bars" aria-hidden="true"></i></button>`;
        document.body.classList.add('lg:pl-64');
        // em telas grandes não há cabeçalho fixo: as barras “grudadas” das páginas sobem para o topo
        if (!document.getElementById('estiloMenuLateral')) {
            const st = document.createElement('style');
            st.id = 'estiloMenuLateral';
            st.textContent = '@media (min-width:1024px){ .top-16.sticky, .sticky.top-16 { top: 0 !important; }'
                + ' body { transition: padding-left .2s; }'
                + ' html.menu-recolhido body { padding-left: 0 !important; }'
                + ' html.menu-recolhido #menuLateral { transform: translateX(-100%) !important; visibility: hidden; }'
                + ' html.menu-recolhido #btnExpandirMenu { display: flex; } }';
            document.head.appendChild(st);
        }
        const menu = $('menuLateral'), fundo = $('menuFundo'), abrir = $('btnMenu');
        const alternarMenu = (aberto) => {
            menu.classList.toggle('-translate-x-full', !aberto);
            fundo.classList.toggle('hidden', !aberto);
            abrir.setAttribute('aria-expanded', String(aberto));
        };
        abrir.addEventListener('click', () => alternarMenu(true));
        $('btnFecharMenu').addEventListener('click', () => alternarMenu(false));
        fundo.addEventListener('click', () => alternarMenu(false));
        menu.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', () => alternarMenu(false)));
        document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') alternarMenu(false); });
        $('btnTemaMovel').addEventListener('click', () => $('btnTema').click());
        // recolher o menu no computador (lembra a escolha entre páginas)
        const raiz = document.documentElement, btnRec = $('btnRecolherMenu'), btnExp = $('btnExpandirMenu');
        const recolher = (rec, guardar = true) => {
            raiz.classList.toggle('menu-recolhido', rec);
            btnRec.setAttribute('aria-expanded', String(!rec));
            btnExp.setAttribute('aria-expanded', String(!rec));
            if (guardar) { try { localStorage.setItem('menuRecolhido', rec ? '1' : '0'); } catch (e) { /* sem armazenamento */ } }
        };
        try { recolher(localStorage.getItem('menuRecolhido') === '1', false); } catch (e) { /* sem armazenamento */ }
        btnRec.addEventListener('click', () => { recolher(true); btnExp.focus(); });
        btnExp.addEventListener('click', () => { recolher(false); btnRec.focus(); });
        const grupo = NAVEGACAO.find((n) => n.paginas.includes(paginaAtual));
        let abas = grupo && SUBNAVEGACAO[grupo.id];
        // fora da época de eleição, as abas de planos ficam ocultas (quem abrir uma delas direto ainda vê todas, para poder navegar)
        if (grupo && grupo.id === 'planos' && !PLANOS_VISIVEIS && !['planos', 'analise-planos'].includes(paginaAtual)) abas = abas.filter((t) => ['resultados', 'partidos'].includes(t.id));
        if (abas && abas.length < 2) abas = null;   // uma aba só não precisa de linha de abas
        const principal = document.querySelector('main');
        if (abas && principal) {
            const extra = APROFUNDAR[grupo.id] || [];
            const aqui = extra.find((t) => t.id === paginaAtual);
            const aba = (t) => { const on = t.id === paginaAtual || (aqui && aqui.pai === t.id);
                return `<a href="${t.href}" ${t.id === paginaAtual ? 'aria-current="page"' : ''}
                    class="px-3.5 py-2 rounded-xl text-sm font-semibold ${on ? 'bg-white dark:bg-slate-700 shadow text-brand-700 dark:text-brand-300' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'}">${t.rotulo}</a>`; };
            // as telas de aprofundamento não têm linha própria: ficam num bloco recolhido dentro da aba 3
            principal.insertAdjacentHTML('afterbegin', `<nav aria-label="Telas desta área" class="mb-5">
                <div class="flex flex-wrap gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 w-fit max-w-full">${abas.map(aba).join('')}</div></nav>`);
        }
    }
    const rod = $('rodape');
    if (rod) {
        rod.outerHTML = `<footer class="bg-slate-900 text-slate-400 py-10 border-t border-slate-800 text-xs">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            <div>
                <h4 class="text-white font-semibold mb-3 uppercase tracking-wider">Fontes oficiais</h4>
                <ul class="space-y-2">
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://divulgacandcontas.tse.jus.br/">TSE — DivulgaCandContas (planos de governo)</a></li>
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://dadosabertos.camara.leg.br/">Câmara dos Deputados — Dados Abertos</a></li>
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://www12.senado.leg.br/dados-abertos">Senado Federal — Dados Abertos</a></li>
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://www.in.gov.br/">Diário Oficial da União</a></li>
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://servicodados.ibge.gov.br/api/docs">IBGE — municípios e população</a></li>
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://dadosabertos.bcb.gov.br/">Banco Central — Dados Abertos (SGS)</a></li>
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://www.tesourotransparente.gov.br/">Tesouro Transparente (dívida pública)</a></li>
                    <li><a class="hover:text-white" target="_blank" rel="noopener" href="https://siconfi.tesouro.gov.br/">Tesouro Nacional — SICONFI (contas dos municípios)</a></li>
                </ul>
            </div>
            <div>
                <h4 class="text-white font-semibold mb-3 uppercase tracking-wider">Compromisso editorial</h4>
                <p class="leading-relaxed">Descrevemos, não avaliamos. Todos os candidatos passam pelo mesmo roteiro, em ordem alfabética, sem ranking. Cada proposta cita o texto original, e citações que não existem no PDF são descartadas automaticamente. Resumos gerados por IA podem conter erros: consulte o documento oficial. Onde ainda não há fonte de dados conectada, dizemos isso claramente.</p>
            </div>
            <div>
                <h4 class="text-white font-semibold mb-3 uppercase tracking-wider">Sobre as votações</h4>
                <p class="leading-relaxed">A consulta de opinião vale apenas para leis e medidas provisórias. É informal, anônima e <b>não é pesquisa eleitoral</b> nem representa a população. Não coletamos CPF, e-mail ou endereço IP para votar.</p>
            </div>
        </div>
        <p class="pt-6 border-t border-slate-800 text-slate-500">Projeto independente e sem vínculo com governo, partidos ou candidaturas.</p>
    </div>
</footer>`;
    }
    const btn = $('btnTema');
    if (btn) {
        btn.addEventListener('click', () => {
            const escuro = document.documentElement.classList.toggle('dark');
            guardar('ic_tema', escuro ? 'dark' : 'light');
        });
    }
}

/* ---------- barra de contexto compacta: “A mostrar dados para: [perfil] em [cidade]” ---------- */
async function montarBarraContexto(idDestino, aoMudar) {
    const destino = $(idDestino);
    if (!destino) return null;
    const p0 = lerPrefs();
    const estado = { perfil: p0.perfil && p0.perfil !== 'todos' ? p0.perfil : '', municipio: p0.municipio || null };
    let perfis = [];
    try { perfis = await api('/api/perfis'); } catch (_) { /* sem perfis, a barra mostra só a cidade */ }
    if (estado.perfil && !perfis.some((x) => x.id === estado.perfil)) estado.perfil = '';
    destino.innerHTML = `<div class="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 shadow-sm text-sm">
        <i class="fa-solid fa-location-dot text-rose-500" aria-hidden="true"></i>
        <span class="font-medium">A mostrar dados para:</span>
        <label class="relative inline-block"><span class="sr-only">Seu perfil</span>
            <select id="ctxPerfil" class="appearance-none font-bold bg-brand-50 dark:bg-brand-950 text-brand-800 dark:text-brand-300 border border-brand-200 dark:border-brand-800 rounded-full pl-3.5 pr-8 py-1.5 focus:ring-2 focus:ring-brand-500">
                <option value="">Todos os perfis</option>${perfis.map((x) => `<option value="${esc(x.id)}">${esc(x.nome)}</option>`).join('')}</select>
            <i class="fa-solid fa-chevron-down absolute right-3 top-2.5 text-[10px] text-brand-700 dark:text-brand-300 pointer-events-none" aria-hidden="true"></i></label>
        <span class="font-medium">em</span>
        <div class="relative">
            <button id="ctxCidade" type="button" class="inline-flex items-center gap-1.5 font-bold bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 rounded-full px-3.5 py-1.5 hover:opacity-90" aria-expanded="false" aria-controls="ctxPop">
                <i class="fa-solid fa-city text-xs" aria-hidden="true"></i><span id="ctxCidadeRotulo">Escolher cidade</span></button>
            <div id="ctxPop" class="hidden absolute left-0 top-full mt-2 w-72 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl p-2">
                <label for="ctxBusca" class="sr-only">Buscar município</label>
                <input id="ctxBusca" type="text" autocomplete="off" placeholder="Digite o nome da cidade…" class="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none">
                <ul id="ctxLista" class="mt-1 max-h-60 overflow-auto text-sm" role="listbox"></ul>
                <button id="ctxSem" type="button" class="hidden w-full mt-1 text-left px-3 py-2 text-xs text-slate-500 hover:underline">Remover cidade</button></div></div></div>`;
    const sel = $('ctxPerfil'), pop = $('ctxPop');
    const desenhar = () => {
        sel.value = estado.perfil;
        $('ctxCidadeRotulo').textContent = estado.municipio ? `${estado.municipio.nome} – ${estado.municipio.uf}` : 'Escolher cidade';
        $('ctxSem').classList.toggle('hidden', !estado.municipio);
    };
    const mudou = () => { salvarPrefsParciais({ perfil: estado.perfil, municipio: estado.municipio }); desenhar(); if (aoMudar) aoMudar({ ...estado }); };
    const alternar = (abrir) => {
        const mostrar = abrir ?? pop.classList.contains('hidden');
        pop.classList.toggle('hidden', !mostrar);
        $('ctxCidade').setAttribute('aria-expanded', String(mostrar));
        if (mostrar) { $('ctxBusca').value = ''; $('ctxLista').innerHTML = ''; setTimeout(() => $('ctxBusca').focus(), 30); }
    };
    sel.addEventListener('change', () => { estado.perfil = sel.value; mudou(); });
    $('ctxCidade').addEventListener('click', () => alternar());
    document.addEventListener('click', (ev) => { if (!ev.target.closest('#ctxPop') && !ev.target.closest('#ctxCidade')) alternar(false); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') alternar(false); });
    $('ctxBusca').addEventListener('input', debounce(async () => {
        const q = $('ctxBusca').value.trim();
        if (q.length < 2) { $('ctxLista').innerHTML = ''; return; }
        try {
            const achados = await api('/api/municipios?q=' + encodeURIComponent(q));
            $('ctxLista').innerHTML = achados.length
                ? achados.map((m) => `<li><button type="button" role="option" data-cod="${esc(m.codigo)}" data-nome="${esc(m.nome)}" data-uf="${esc(m.uf)}" class="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">${esc(m.nome)} <span class="text-slate-400">– ${esc(m.uf)}</span></button></li>`).join('')
                : '<li class="px-3 py-2 text-slate-500">Nenhum município encontrado.</li>';
        } catch (e) { $('ctxLista').innerHTML = `<li class="px-3 py-2 text-rose-600 text-xs">${esc(e.message)}</li>`; }
    }, 250));
    $('ctxLista').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-cod]'); if (!b) return;
        estado.municipio = { codigo: Number(b.dataset.cod), nome: b.dataset.nome, uf: b.dataset.uf };
        alternar(false); mudou();
    });
    $('ctxSem').addEventListener('click', () => { estado.municipio = null; alternar(false); mudou(); });
    desenhar();
    return {
        get perfil() { return estado.perfil; }, get municipio() { return estado.municipio; },
        perfis,
        definirPerfil(id) { estado.perfil = id; mudou(); },
    };
}


/* Gráficos no estilo do site: Inter e linhas de grade em tinta suave. */
if (window.Chart) {
    Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.borderColor = 'rgba(17,17,17,.25)';
}
