/**
 * Horizon Tuning - Interface Técnica de Telemetria, Limites, Diagramas CAD e Gráficos Dinâmicos
 */

const $ = (id) => document.getElementById(id);
const setText = (id, valor) => { const el = $(id); if (el) el.innerText = valor; };
const setDisplay = (id, visivel) => { const el = $(id); if (el) el.style.display = visivel ? '' : 'none'; };

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
window.escapeHtml = escapeHtml;

const STORAGE_KEY_ESTADO = 'horizon_tuning_estado_ativo_v2';

let visaoAtiva = 'cockpit';
let abaTuningAtiva = 'pneus';
let carrosGaragem = [];
let carroAtivo = null;
let ultimoRelatorioIa = null;
let timerSyncServidor = null;
window.limitesAtuais = null;

// Campos do painel manual de tunagem que podem ser ativados/desativados no cálculo
const CAMPOS_PAINEL_TUNING = [
    'pneuDianteiro', 'pneuTraseiro',
    'camberDianteiro', 'camberTraseiro', 'toeDianteiro', 'toeTraseiro', 'casterDianteiro',
    'molaDianteira', 'molaTraseira', 'arbDianteira', 'arbTraseira', 'alturaDianteira', 'alturaTraseira',
    'retornoDianteiro', 'retornoTraseiro', 'compDianteira', 'compTraseira',
    'aeroDianteira', 'aeroTraseira',
    'freioBalanco', 'freioPressao'
];
let camposDesativados = new Set();

function listaCamposDesativados() {
    return CAMPOS_PAINEL_TUNING.filter(id => camposDesativados.has(id));
}

function acharCardDoCampo(el) {
    let p = el ? el.parentElement : null;
    while (p && p !== document.body) {
        if (typeof p.className === 'string' && p.className.includes('bg-[#111111]')) return p;
        p = p.parentElement;
    }
    return null;
}

function aplicarSelectsTunagem() {
    CAMPOS_PAINEL_TUNING.forEach(id => {
        const range = $(id);
        if (!range) return;
        const card = acharCardDoCampo(range);
        if (!card) return;

        let sel = $('toggle-' + id);
        if (!sel) {
            const linha = card.querySelector('div.flex.justify-between');
            if (!linha) return;
            sel = document.createElement('select');
            sel.id = 'toggle-' + id;
            sel.className = 'bg-neutral-900 border border-neutral-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-white cursor-pointer';
            sel.setAttribute('aria-label', 'Ativar ou desativar o valor no cálculo');
            sel.innerHTML = '<option value="1">Ativo</option><option value="0">Desativado</option>';
            sel.addEventListener('change', () => alternarCampoPainel(id, sel.value === '1'));

            const spanTxt = linha.querySelector('span');
            const wrap = document.createElement('div');
            wrap.className = 'flex items-center gap-2';
            if (spanTxt) wrap.appendChild(spanTxt);
            wrap.appendChild(sel);
            linha.appendChild(wrap);
        }

        const desativado = camposDesativados.has(id);
        sel.value = desativado ? '0' : '1';
        card.classList.toggle('opacity-50', desativado);
        card.classList.toggle('border-dashed', desativado);
        [range, $(id + '_num')].forEach(el => { if (el) el.disabled = desativado; });
    });
}

function definirCamposDesativados(lista) {
    camposDesativados = new Set((Array.isArray(lista) ? lista : []).filter(id => CAMPOS_PAINEL_TUNING.includes(id)));
    aplicarSelectsTunagem();
}

function alternarCampoPainel(id, ativo) {
    if (ativo) camposDesativados.delete(id); else camposDesativados.add(id);
    aplicarSelectsTunagem();
    salvarEstadoLocal();
    atualizarInterface();
}

// Instâncias dos gráficos Chart.js para atualização dinâmica sem recriação desnecessária
const graficosInstancias = {
    motorTracao: null,
    aeroDownforce: null,
    rolagem: null,
    envelopeLimites: null
};

// ==========================================
// 1. SISTEMA DE NAVEGAÇÃO ENTRE PÁGINAS/VISÕES
// ==========================================
function navegarPara(visao) {
    visaoAtiva = visao;

    document.querySelectorAll('.visao-conteudo').forEach(el => el.classList.add('hidden'));
    const visaoAlvo = $(`visao-${visao}`);
    if (visaoAlvo) {
        visaoAlvo.classList.remove('hidden');
        visaoAlvo.classList.add('animate-fade-in');
    }

    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        btn.classList.remove('active', 'border-neutral-700');
        btn.classList.add('border-transparent');
    });

    const btnAtivo = $(`nav-btn-${visao}`);
    if (btnAtivo) {
        btnAtivo.classList.add('active', 'border-neutral-700');
        btnAtivo.classList.remove('border-transparent');
    }

    // Atualiza URL de maneira limpa para preservar a aba ativa na navegação
    try {
        const url = new URL(window.location.href);
        url.searchParams.set('visao', visao);
        window.history.replaceState({ visao }, '', url.toString());
    } catch (e) { /* ignora em ambientes restritos */ }

    // Atualização dinâmica de Título e Metadados SEO no cliente
    try {
        const seoEl = $('seo-paginas');
        if (seoEl) {
            const mapaSeo = JSON.parse(seoEl.textContent);
            if (mapaSeo && mapaSeo[visao]) {
                document.title = mapaSeo[visao].titulo;
                const metaDesc = document.querySelector('meta[name="description"]');
                if (metaDesc) metaDesc.setAttribute('content', mapaSeo[visao].descricao);
            }
        }
    } catch (e) { /* silencioso */ }

    if (visao === 'garagem') {
        renderizarGaragemCards();
    } else if (visao === 'agente') {
        carregarConfiguracoesAgenteNaAba();
    }

    atualizarInterface();
}

// Sincronização instantânea de Slider <-> Input Numérico com respeito aos limites ativos
function syncVar(id, valor) {
    const elRange = document.getElementById(id);
    const elNum = document.getElementById(id + '_num');

    let numVal = parseFloat(valor);
    if (!isNaN(numVal) && elRange) {
        const min = parseFloat(elRange.min);
        const max = parseFloat(elRange.max);
        if (!isNaN(min) && numVal < min) numVal = min;
        if (!isNaN(max) && numVal > max) numVal = max;
    }

    const valFinal = !isNaN(numVal) ? numVal : valor;

    if (elRange && String(elRange.value) !== String(valFinal)) elRange.value = valFinal;
    if (elNum && String(elNum.value) !== String(valFinal)) {
        elNum.value = valFinal;
        if (typeof AppCore !== 'undefined') {
            AppCore.animate(elNum, 'animate-pulse-fast');
        }
    }

    salvarEstadoLocal();
}

// Alternar abas internas do Painel de Tuning Manual
function mudarAbaTuning(idAba, btn) {
    if (idAba === 'ficha') {
        const painelFicha = $('secao-ficha-tecnica-base');
        if (painelFicha) painelFicha.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }

    abaTuningAtiva = idAba;

    document.querySelectorAll('.tuning-aba-conteudo').forEach(el => el.classList.add('hidden'));
    const alvo = $('tuning-aba-' + idAba);
    if (alvo) alvo.classList.remove('hidden');

    document.querySelectorAll('.tuning-aba-btn').forEach(el => {
        el.classList.remove('bg-white', 'text-black', 'font-bold');
        el.classList.add('bg-neutral-900', 'text-neutral-400', 'font-semibold', 'border', 'border-neutral-800');
    });

    const botaoAlvo = btn || Array.from(document.querySelectorAll('.tuning-aba-btn')).find(b => (b.getAttribute('onclick') || '').includes(`'${idAba}'`));
    if (botaoAlvo) {
        botaoAlvo.classList.remove('bg-neutral-900', 'text-neutral-400', 'font-semibold', 'border', 'border-neutral-800');
        botaoAlvo.classList.add('bg-white', 'text-black', 'font-bold');
    }

    atualizarInterface();
}

// ==========================================
// 2. VALIDAÇÃO, CARREGAMENTO E SINCRONIZAÇÃO DE LIMITES E FICHA BASE
// ==========================================
function numOuPadrao(val, padrao) {
    const n = parseFloat(val);
    return isNaN(n) ? padrao : n;
}

function aplicarLimitesNosInputs(lim) {
    if (!lim) return;
    window.limitesAtuais = lim;

    const pneuMin = numOuPadrao(lim.pneuDiantMin ?? lim.pneuMin, 1.0);
    const pneuMax = numOuPadrao(lim.pneuDiantMax ?? lim.pneuMax, 3.5);
    const camberMin = numOuPadrao(lim.camberDiantMin ?? lim.camberMin, -5.0);
    const camberMax = numOuPadrao(lim.camberDiantMax ?? lim.camberMax, 5.0);
    const toeMin = numOuPadrao(lim.toeDiantMin ?? lim.toeMin, -5.0);
    const toeMax = numOuPadrao(lim.toeDiantMax ?? lim.toeMax, 5.0);
    const casterMin = numOuPadrao(lim.casterMin, 1.0);
    const casterMax = numOuPadrao(lim.casterMax, 7.0);
    const arbMin = numOuPadrao(lim.arbDiantMin ?? lim.arbMin, 1.0);
    const arbMax = numOuPadrao(lim.arbDiantMax ?? lim.arbMax, 65.0);
    const molaDMin = numOuPadrao(lim.molaDiantMin ?? lim.molaMin, 59.1);
    const molaDMax = numOuPadrao(lim.molaDiantMax ?? lim.molaMax, 295.5);
    const molaTMin = numOuPadrao(lim.molaTrasMin ?? lim.molaMin, 59.1);
    const molaTMax = numOuPadrao(lim.molaTrasMax ?? lim.molaMax, 295.5);
    const altDMin = numOuPadrao(lim.alturaDiantMin ?? lim.alturaMin, 12.1);
    const altDMax = numOuPadrao(lim.alturaDiantMax ?? lim.alturaMax, 14.8);
    const altTMin = numOuPadrao(lim.alturaTrasMin ?? lim.alturaMin, 10.8);
    const altTMax = numOuPadrao(lim.alturaTrasMax ?? lim.alturaMax, 13.5);
    const retMin = numOuPadrao(lim.retornoDiantMin ?? lim.retornoMin, 1.0);
    const retMax = numOuPadrao(lim.retornoDiantMax ?? lim.retornoMax, 20.0);
    const compMin = numOuPadrao(lim.compDiantMin ?? lim.compMin, 1.0);
    const compMax = numOuPadrao(lim.compDiantMax ?? lim.compMax, 20.0);
    const aeroDMin = numOuPadrao(lim.aeroDiantMin ?? lim.aeroMin, 94.0);
    const aeroDMax = numOuPadrao(lim.aeroDiantMax ?? lim.aeroMax, 179.0);
    const aeroTMin = numOuPadrao(lim.aeroTrasMin ?? lim.aeroMin, 112.0);
    const aeroTMax = numOuPadrao(lim.aeroTrasMax ?? lim.aeroMax, 219.0);
    const freioPMin = numOuPadrao(lim.freioPressaoMin, 50.0);
    const freioPMax = numOuPadrao(lim.freioPressaoMax, 200.0);
    const freioBMin = numOuPadrao(lim.freioBalancoMin, 0.0);
    const freioBMax = numOuPadrao(lim.freioBalancoMax, 100.0);

    const mapaInputs = [
        { id: 'pneuDianteiro', min: pneuMin, max: pneuMax },
        { id: 'pneuTraseiro', min: numOuPadrao(lim.pneuTrasMin ?? lim.pneuMin, pneuMin), max: numOuPadrao(lim.pneuTrasMax ?? lim.pneuMax, pneuMax) },
        { id: 'camberDianteiro', min: camberMin, max: camberMax },
        { id: 'camberTraseiro', min: camberMin, max: camberMax },
        { id: 'toeDianteiro', min: toeMin, max: toeMax },
        { id: 'toeTraseiro', min: toeMin, max: toeMax },
        { id: 'casterDianteiro', min: casterMin, max: casterMax },
        { id: 'arbDianteira', min: arbMin, max: arbMax },
        { id: 'arbTraseira', min: arbMin, max: arbMax },
        { id: 'molaDianteira', min: molaDMin, max: molaDMax },
        { id: 'molaTraseira', min: molaTMin, max: molaTMax },
        { id: 'alturaDianteira', min: altDMin, max: altDMax },
        { id: 'alturaTraseira', min: altTMin, max: altTMax },
        { id: 'retornoDianteiro', min: retMin, max: retMax },
        { id: 'retornoTraseiro', min: retMin, max: retMax },
        { id: 'compDianteira', min: compMin, max: compMax },
        { id: 'compTraseira', min: compMin, max: compMax },
        { id: 'aeroDianteira', min: aeroDMin, max: aeroDMax },
        { id: 'aeroTraseira', min: aeroTMin, max: aeroTMax },
        { id: 'freioBalanco', min: freioBMin, max: freioBMax },
        { id: 'freioPressao', min: freioPMin, max: freioPMax }
    ];

    mapaInputs.forEach(({ id, min, max }) => {
        const elRange = $(id);
        const elNum = $(id + '_num');
        if (elRange && !isNaN(min) && !isNaN(max) && max >= min) {
            elRange.min = min;
            elRange.max = max;
            const valAtual = parseFloat(elRange.value);
            if (!isNaN(valAtual)) {
                if (valAtual < min) elRange.value = min;
                if (valAtual > max) elRange.value = max;
            }
        }
        if (elNum && !isNaN(min) && !isNaN(max) && max >= min) {
            elNum.min = min;
            elNum.max = max;
            if (elRange) elNum.value = elRange.value;
        }
    });

    // Atualiza indicadores de faixa nas categorias de Tuning Manual
    setText('badge-lim-pneu', `Min: ${pneuMin} | Max: ${pneuMax} Bar`);
    setText('badge-lim-camber', `Camber: ${camberMin}° a ${camberMax}°`);
    setText('badge-lim-toe', `Toe: ${toeMin}° a ${toeMax}°`);
    setText('badge-lim-caster', `Caster: ${casterMin}° a ${casterMax}°`);
    setText('badge-lim-mola', `D: ${molaDMin}-${molaDMax} | T: ${molaTMin}-${molaTMax}`);
    setText('badge-lim-arb', `ARB: ${arbMin}-${arbMax}`);
    setText('badge-lim-altura', `D: ${altDMin}-${altDMax} | T: ${altTMin}-${altTMax} cm`);
    setText('badge-lim-amort', `Ret: ${retMin}-${retMax} | Comp: ${compMin}-${compMax}`);
    setText('badge-lim-aero', `D: ${aeroDMin}-${aeroDMax} | T: ${aeroTMin}-${aeroTMax} kgf`);
    setText('badge-lim-freio', `Pressão: ${freioPMin}% a ${freioPMax}%`);
}

function preencherPainelLimitesInputs(lim) {
    if (!lim) return;
    const camposLim = [
        { k: 'molaDiantMin', def: 59.1 }, { k: 'molaDiantMax', def: 295.5 },
        { k: 'molaTrasMin', def: 59.1 }, { k: 'molaTrasMax', def: 295.5 },
        { k: 'alturaDiantMin', def: 12.1 }, { k: 'alturaDiantMax', def: 14.8 },
        { k: 'alturaTrasMin', def: 10.8 }, { k: 'alturaTrasMax', def: 13.5 },
        { k: 'aeroDiantMin', def: 94 }, { k: 'aeroDiantMax', def: 179 },
        { k: 'aeroTrasMin', def: 112 }, { k: 'aeroTrasMax', def: 219 },
        { k: 'arbMin', def: 1.0 }, { k: 'arbMax', def: 65.0 },
        { k: 'pneuMin', def: 1.0 }, { k: 'pneuMax', def: 3.5 },
        { k: 'retornoMin', def: 1.0 }, { k: 'retornoMax', def: 20.0 },
        { k: 'compMin', def: 1.0 }, { k: 'compMax', def: 20.0 },
        { k: 'camberMin', def: -5.0 }, { k: 'camberMax', def: 5.0 },
        { k: 'toeMin', def: -5.0 }, { k: 'toeMax', def: 5.0 },
        { k: 'casterMin', def: 1.0 }, { k: 'casterMax', def: 7.0 },
        { k: 'freioPressaoMin', def: 50 }, { k: 'freioPressaoMax', def: 200 }
    ];
    camposLim.forEach(({ k, def }) => {
        const el = $('lim_' + k);
        if (el) {
            const val = lim[k] !== undefined && lim[k] !== null && !isNaN(parseFloat(lim[k])) ? lim[k] : def;
            el.value = val;
        }
    });
}

function validarLimitesDoPainel() {
    const pares = [
        { minId: 'lim_pneuMin', maxId: 'lim_pneuMax', nome: 'Pressão dos Pneus (Bar)', positivo: true },
        { minId: 'lim_camberMin', maxId: 'lim_camberMax', nome: 'Cambagem (°)', positivo: false },
        { minId: 'lim_toeMin', maxId: 'lim_toeMax', nome: 'Convergência / Toe (°)', positivo: false },
        { minId: 'lim_casterMin', maxId: 'lim_casterMax', nome: 'Caster Dianteiro (°)', positivo: true },
        { minId: 'lim_molaDiantMin', maxId: 'lim_molaDiantMax', nome: 'Mola Dianteira', positivo: true },
        { minId: 'lim_molaTrasMin', maxId: 'lim_molaTrasMax', nome: 'Mola Traseira', positivo: true },
        { minId: 'lim_alturaDiantMin', maxId: 'lim_alturaDiantMax', nome: 'Altura Dianteira (cm)', positivo: true },
        { minId: 'lim_alturaTrasMin', maxId: 'lim_alturaTrasMax', nome: 'Altura Traseira (cm)', positivo: true },
        { minId: 'lim_arbMin', maxId: 'lim_arbMax', nome: 'Barras Estabilizadoras (ARB)', positivo: true },
        { minId: 'lim_retornoMin', maxId: 'lim_retornoMax', nome: 'Amortecimento de Retorno', positivo: true },
        { minId: 'lim_compMin', maxId: 'lim_compMax', nome: 'Amortecimento de Compressão', positivo: true },
        { minId: 'lim_aeroDiantMin', maxId: 'lim_aeroDiantMax', nome: 'Aerodinâmica Dianteira (kgf)', positivo: false },
        { minId: 'lim_aeroTrasMin', maxId: 'lim_aeroTrasMax', nome: 'Aerodinâmica Traseira (kgf)', positivo: false },
        { minId: 'lim_freioPressaoMin', maxId: 'lim_freioPressaoMax', nome: 'Pressão de Freio (%)', positivo: true }
    ];

    const erros = [];
    pares.forEach(p => {
        const elMin = $(p.minId);
        const elMax = $(p.maxId);
        if (!elMin || !elMax) return;

        const vMin = parseFloat(elMin.value);
        const vMax = parseFloat(elMax.value);

        let invalido = false;
        if (isNaN(vMin) || isNaN(vMax)) {
            erros.push(`${p.nome}: preencha valores numéricos válidos.`);
            invalido = true;
        } else if (vMin > vMax) {
            erros.push(`${p.nome}: valor mínimo (${vMin}) não pode ser superior ao máximo (${vMax}).`);
            invalido = true;
        } else if (p.positivo && vMin <= 0) {
            erros.push(`${p.nome}: valor mínimo deve ser maior que zero.`);
            invalido = true;
        }

        [elMin, elMax].forEach(el => {
            if (invalido) {
                el.classList.add('border-red-500', 'text-red-400');
                el.classList.remove('border-neutral-700', 'text-white');
            } else {
                el.classList.remove('border-red-500', 'text-red-400');
                el.classList.add('border-neutral-700', 'text-white');
            }
        });
    });

    const alertaEl = $('limites-alerta-validacao');
    const badgeHeader = $('badge-status-limites-header');
    const btnSalvar = $('btn-salvar-ficha-limites');

    if (erros.length > 0) {
        if (alertaEl) {
            alertaEl.classList.remove('hidden');
            alertaEl.innerHTML = `<div class="font-bold text-red-400 mb-1">Erro de Validação nos Limites:</div><ul class="list-disc pl-4 space-y-0.5">${erros.map(e => `<li>${e}</li>`).join('')}</ul>`;
        }
        if (badgeHeader) {
            badgeHeader.className = 'status-badge status-danger';
            badgeHeader.innerText = 'Limites Inválidos (Mín > Máx)';
        }
        if (btnSalvar) btnSalvar.disabled = true;
        return { valido: false, erros, limites: null };
    }

    if (alertaEl) {
        alertaEl.classList.add('hidden');
        alertaEl.innerHTML = '';
    }
    if (badgeHeader) {
        badgeHeader.className = 'status-badge status-success';
        badgeHeader.innerText = 'Limites Validados';
    }
    if (btnSalvar) btnSalvar.disabled = false;

    const vLim = (k, def) => numOuPadrao($('lim_' + k)?.value, def);
    const limites = {
        molaDiantMin: vLim('molaDiantMin', 59.1),
        molaDiantMax: vLim('molaDiantMax', 295.5),
        molaTrasMin: vLim('molaTrasMin', 59.1),
        molaTrasMax: vLim('molaTrasMax', 295.5),
        molaMin: Math.min(vLim('molaDiantMin', 59.1), vLim('molaTrasMin', 59.1)),
        molaMax: Math.max(vLim('molaDiantMax', 295.5), vLim('molaTrasMax', 295.5)),
        alturaDiantMin: vLim('alturaDiantMin', 12.1),
        alturaDiantMax: vLim('alturaDiantMax', 14.8),
        alturaTrasMin: vLim('alturaTrasMin', 10.8),
        alturaTrasMax: vLim('alturaTrasMax', 13.5),
        alturaMin: Math.min(vLim('alturaDiantMin', 12.1), vLim('alturaTrasMin', 10.8)),
        alturaMax: Math.max(vLim('alturaDiantMax', 14.8), vLim('alturaTrasMax', 13.5)),
        aeroDiantMin: vLim('aeroDiantMin', 94),
        aeroDiantMax: vLim('aeroDiantMax', 179),
        aeroTrasMin: vLim('aeroTrasMin', 112),
        aeroTrasMax: vLim('aeroTrasMax', 219),
        aeroMin: Math.min(vLim('aeroDiantMin', 94), vLim('aeroTrasMin', 112)),
        aeroMax: Math.max(vLim('aeroDiantMax', 179), vLim('aeroTrasMax', 219)),
        arbDiantMin: vLim('arbMin', 1.0),
        arbDiantMax: vLim('arbMax', 65.0),
        arbTrasMin: vLim('arbMin', 1.0),
        arbTrasMax: vLim('arbMax', 65.0),
        arbMin: vLim('arbMin', 1.0),
        arbMax: vLim('arbMax', 65.0),
        pneuDiantMin: vLim('pneuMin', 1.0),
        pneuDiantMax: vLim('pneuMax', 3.5),
        pneuTrasMin: vLim('pneuMin', 1.0),
        pneuTrasMax: vLim('pneuMax', 3.5),
        pneuMin: vLim('pneuMin', 1.0),
        pneuMax: vLim('pneuMax', 3.5),
        retornoDiantMin: vLim('retornoMin', 1.0),
        retornoDiantMax: vLim('retornoMax', 20.0),
        retornoTrasMin: vLim('retornoMin', 1.0),
        retornoTrasMax: vLim('retornoMax', 20.0),
        retornoMin: vLim('retornoMin', 1.0),
        retornoMax: vLim('retornoMax', 20.0),
        compDiantMin: vLim('compMin', 1.0),
        compDiantMax: vLim('compMax', 20.0),
        compTrasMin: vLim('compMin', 1.0),
        compTrasMax: vLim('compMax', 20.0),
        compMin: vLim('compMin', 1.0),
        compMax: vLim('compMax', 20.0),
        camberDiantMin: vLim('camberMin', -5.0),
        camberDiantMax: vLim('camberMax', 5.0),
        camberTrasMin: vLim('camberMin', -5.0),
        camberTrasMax: vLim('camberMax', 5.0),
        camberMin: vLim('camberMin', -5.0),
        camberMax: vLim('camberMax', 5.0),
        toeDiantMin: vLim('toeMin', -5.0),
        toeDiantMax: vLim('toeMax', 5.0),
        toeTrasMin: vLim('toeMin', -5.0),
        toeTrasMax: vLim('toeMax', 5.0),
        toeMin: vLim('toeMin', -5.0),
        toeMax: vLim('toeMax', 5.0),
        casterMin: vLim('casterMin', 1.0),
        casterMax: vLim('casterMax', 7.0),
        freioPressaoMin: vLim('freioPressaoMin', 50),
        freioPressaoMax: vLim('freioPressaoMax', 200),
        freioBalancoMin: 0,
        freioBalancoMax: 100
    };

    return { valido: true, erros: [], limites };
}

function aoEditarFichaOuLimites() {
    const validacao = validarLimitesDoPainel();
    if (typeof atualizarPipelineBancada === 'function') {
        atualizarPipelineBancada(validacao.valido ? 'engine' : 'input');
    }
    if (validacao.valido && validacao.limites) {
        aplicarLimitesNosInputs(validacao.limites);
        if (carroAtivo) {
            carroAtivo.limites = validacao.limites;
        }
    }

    if (carroAtivo) {
        const nomeDigitado = $('formCarro_nome')?.value?.trim();
        if (nomeDigitado) carroAtivo.nome = nomeDigitado;
        carroAtivo.potencia = numOuPadrao($('potencia')?.value, carroAtivo.potencia);
        carroAtivo.unidadePotencia = $('unidadePotencia')?.value || 'kW';
        carroAtivo.torque = numOuPadrao($('torque')?.value, carroAtivo.torque);
        carroAtivo.unidadeTorque = $('unidadeTorque')?.value || 'Nm';
        carroAtivo.peso = numOuPadrao($('peso')?.value, carroAtivo.peso);
        carroAtivo.pesoDianteira = numOuPadrao($('pesoDianteira')?.value, carroAtivo.pesoDianteira);
        carroAtivo.cilindrada = numOuPadrao($('cilindrada')?.value, carroAtivo.cilindrada);
        carroAtivo.transmissao = $('transmissao')?.value || 'AWD';
        carroAtivo.posicaoMotor = $('posicaoMotor')?.value || 'Dianteiro';
        carroAtivo.tipoPneu = $('tipoPneu')?.value || 'Semi-Slick';
        carroAtivo.velocidadeMaxima = numOuPadrao($('velocidadeMaxima')?.value, carroAtivo.velocidadeMaxima);
        carroAtivo.acel0a97 = numOuPadrao($('acel0a97')?.value, carroAtivo.acel0a97);
        carroAtivo.acel0a161 = numOuPadrao($('acel0a161')?.value, carroAtivo.acel0a161);
        carroAtivo.gLateral = numOuPadrao($('gLateral')?.value, carroAtivo.gLateral);
        carroAtivo.estiloPilotagem = $('estiloPilotagem')?.value || 'Circuito e Rua';
        carroAtivo.usoUrbano = $('usoUrbano')?.value === '1';

        atualizarHeaderCarro(carroAtivo);
    }

    salvarEstadoLocal();
    atualizarInterface();

    // Sincronização automática silenciosa com o servidor quando os limites estão válidos
    if (validacao.valido) {
        clearTimeout(timerSyncServidor);
        timerSyncServidor = setTimeout(() => {
            sincronizarFichaELimitesSilencioso();
        }, 900);
    }
}

async function sincronizarFichaELimitesSilencioso() {
    if (!carroAtivo || !carroAtivo.id) return;
    const validacao = validarLimitesDoPainel();
    if (!validacao.valido) return;

    try {
        const s = coletarSetup();
        const payload = {
            nome: carroAtivo.nome,
            cilindrada: s.cilindrada,
            potencia: s.potencia,
            unidadePotencia: s.unidadePotencia,
            torque: s.torque,
            unidadeTorque: s.unidadeTorque,
            peso: s.peso,
            pesoDianteira: s.pesoDianteira,
            transmissao: s.transmissao,
            posicaoMotor: s.posicaoMotor,
            velocidadeMaxima: s.velocidadeMaxima,
            acel0a97: s.acel0a97,
            acel0a161: s.acel0a161,
            gLateral: s.gLateral,
            tipoPneu: s.tipoPneu,
            estiloPilotagem: s.estiloPilotagem,
            usoUrbano: s.usoUrbano,
            limites: validacao.limites
        };

        await fetch(`/api/cars/${carroAtivo.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
    } catch (e) { /* silencioso */ }
}

// Persistência local para que a navegação entre páginas HTML ou recarregamentos nunca percam o estado
function salvarEstadoLocal() {
    try {
        const estado = {
            carId: carroAtivo ? carroAtivo.id : null,
            setup: coletarSetup(),
            limites: window.limitesAtuais || null,
            timestamp: Date.now()
        };
        localStorage.setItem(STORAGE_KEY_ESTADO, JSON.stringify(estado));
    } catch (e) { /* ignora se storage indisponível */ }
}

function restaurarEstadoLocalParaCarro(carId) {
    try {
        const bruto = localStorage.getItem(STORAGE_KEY_ESTADO);
        if (!bruto) return false;
        const estado = JSON.parse(bruto);
        if (!estado || String(estado.carId) !== String(carId) || !estado.setup) return false;

        if (estado.limites) {
            preencherPainelLimitesInputs(estado.limites);
            aplicarLimitesNosInputs(estado.limites);
        }

        const s = estado.setup;
        Object.keys(s).forEach(k => {
            if (k === 'usoUrbano') {
                if ($('usoUrbano')) $('usoUrbano').value = s.usoUrbano ? '1' : '0';
                return;
            }
            const el = $(k);
            if (el && s[k] !== undefined && s[k] !== null) {
                el.value = s[k];
                const elNum = $(k + '_num');
                if (elNum) elNum.value = s[k];
            }
        });
        definirCamposDesativados(s.camposDesativados || []);
        return true;
    } catch (e) {
        return false;
    }
}

async function atualizarLimites() {
    try {
        const response = await fetch('/api/limits');
        const limitesSalvos = await response.json();
        aplicarLimitesNosInputs(limitesSalvos);
        return limitesSalvos;
    } catch (e) {
        console.warn('Usando valores padrão do sistema.', e);
        return null;
    }
}

async function carregarGaragemSqlite(carIdPreferencial = null) {
    try {
        const [resCars, limitesGlobais] = await Promise.all([
            fetch('/api/cars'),
            atualizarLimites()
        ]);
        carrosGaragem = await resCars.json();

        const select = $('seletorCarroGaragem');
        if (select) {
            select.innerHTML = '';
            carrosGaragem.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.className = 'bg-neutral-900 text-white';
                opt.textContent = `${c.nome} (${c.potencia}${c.unidadePotencia} • ${c.transmissao})`;
                select.appendChild(opt);
            });
        }

        const idAlvo = carIdPreferencial || (limitesGlobais && limitesGlobais.activeCarId) || (carrosGaragem[0] && carrosGaragem[0].id);
        if (idAlvo) {
            if (select) select.value = idAlvo;
            await selecionarCarroDaGaragem(idAlvo, false);
        }
    } catch (e) {
        console.error('Erro ao carregar garagem SQLite:', e);
    }
}

async function selecionarCarroDaGaragem(carId, mostrarNotificacao = true) {
    const carro = carrosGaragem.find(c => String(c.id) === String(carId));
    if (!carro) return;
    carroAtivo = carro;

    const sel = $('seletorCarroGaragem');
    if (sel && sel.value !== String(carId)) sel.value = carId;

    if ($('formCarro_id')) $('formCarro_id').value = carro.id;
    if ($('formCarro_nome')) $('formCarro_nome').value = carro.nome || '';

    // Preenche e aplica os limites específicos do carro
    if (carro.limites) {
        preencherPainelLimitesInputs(carro.limites);
        aplicarLimitesNosInputs(carro.limites);
    }

    // Preenche a Ficha Técnica Base com os valores do carro selecionado
    const camposFicha = [
        'potencia', 'unidadePotencia', 'torque', 'unidadeTorque', 'peso', 'pesoDianteira',
        'cilindrada', 'transmissao', 'posicaoMotor', 'velocidadeMaxima',
        'acel0a97', 'acel0a161', 'gLateral', 'tipoPneu', 'estiloPilotagem'
    ];
    camposFicha.forEach(campo => {
        const el = $(campo);
        if (el && carro[campo] !== undefined && carro[campo] !== null) {
            el.value = carro[campo];
        }
    });

    if ($('usoUrbano')) {
        $('usoUrbano').value = carro.usoUrbano ? '1' : '0';
    }

    // Restaura ajustes manuais em andamento se forem do mesmo carro ativo
    if (!restaurarEstadoLocalParaCarro(carro.id)) {
        definirCamposDesativados([]);
    }

    atualizarHeaderCarro(carro);
    validarLimitesDoPainel();
    atualizarInterface();
    await carregarListaSetups(carro.id);

    if (mostrarNotificacao && typeof AppCore !== 'undefined') {
        AppCore.showToast(`Veículo "${carro.nome}" ativado na bancada.`);
    }

    if (visaoAtiva === 'garagem') {
        renderizarGaragemCards();
    }
}

function atualizarHeaderCarro(carro) {
    if (!carro) return;

    const badgeContainer = $('header-brand-logo');
    if (badgeContainer && typeof BrandLogos !== 'undefined') {
        badgeContainer.innerHTML = BrandLogos.renderBadge(carro.nome, 'sm');
    }

    setText('header-carro-nome', carro.nome);
    setText('header-carro-specs', `${carro.potencia} ${carro.unidadePotencia} • ${carro.transmissao} • ${carro.velocidadeMaxima} km/h`);

    const optAtivo = document.querySelector(`#seletorCarroGaragem option[value="${carro.id}"]`);
    if (optAtivo) {
        optAtivo.textContent = `${carro.nome} (${carro.potencia}${carro.unidadePotencia} • ${carro.transmissao})`;
    }
}

function coletarSetup() {
    const v = (id, def = 0) => {
        const val = parseFloat($(id)?.value);
        return isNaN(val) ? def : val;
    };
    const vs = (id, def = '') => $(id)?.value || def;

    return {
        carId: carroAtivo ? carroAtivo.id : null,
        nomeCarro: ($('formCarro_nome')?.value?.trim()) || (carroAtivo ? carroAtivo.nome : 'Veículo Customizado'),
        estiloPilotagem: vs('estiloPilotagem', 'Circuito e Rua'),
        usoUrbano: vs('usoUrbano', '1') === '1',
        transmissao: vs('transmissao', 'AWD'),
        tipoPneu: vs('tipoPneu', 'Semi-Slick'),
        posicaoMotor: vs('posicaoMotor', 'Dianteiro'),
        peso: v('peso', 1449),
        potencia: v('potencia', 955),
        unidadePotencia: vs('unidadePotencia', 'kW'),
        torque: v('torque', 1069),
        unidadeTorque: vs('unidadeTorque', 'Nm'),
        cilindrada: v('cilindrada', 5.40),
        pesoDianteira: v('pesoDianteira', 55),
        velocidadeMaxima: v('velocidadeMaxima', 394),
        acel0a97: v('acel0a97', 1.750),
        acel0a161: v('acel0a161', 3.567),
        gLateral: v('gLateral', 1.32),
        pneuDianteiro: v('pneuDianteiro', 1.95),
        pneuTraseiro: v('pneuTraseiro', 1.85),
        camberDianteiro: v('camberDianteiro', -2.1),
        camberTraseiro: v('camberTraseiro', -1.4),
        toeDianteiro: v('toeDianteiro', -0.10),
        toeTraseiro: v('toeTraseiro', 0.15),
        casterDianteiro: v('casterDianteiro', 6.2),
        molaDianteira: v('molaDianteira', 168.0),
        molaTraseira: v('molaTraseira', 144.5),
        arbDianteira: v('arbDianteira', 26.5),
        arbTraseira: v('arbTraseira', 38.0),
        compDianteira: v('compDianteira', 5.8),
        retornoDianteiro: v('retornoDianteiro', 10.6),
        compTraseira: v('compTraseira', 4.7),
        retornoTraseiro: v('retornoTraseiro', 8.6),
        alturaDianteira: v('alturaDianteira', 13.0),
        alturaTraseira: v('alturaTraseira', 12.1),
        freioBalanco: v('freioBalanco', 54.0),
        freioPressao: v('freioPressao', 105.0),
        aeroDianteira: v('aeroDianteira', 152.0),
        aeroTraseira: v('aeroTraseira', 176.0),
        diffDiantAcel: v('diffDiantAcel', 28),
        diffDiantDesac: v('diffDiantDesac', 8),
        diffTrasAcel: v('diffTrasAcel', 68),
        diffTrasDesac: v('diffTrasDesac', 22),
        diffCentro: v('diffCentro', 68),
        camposDesativados: listaCamposDesativados(),
    };
}

function atualizarTextos(setup) {
    const trasPct = (100 - setup.pesoDianteira).toFixed(1).replace('.0', '');
    setText('txt-pesoDianteira', `Distribuição: ${setup.pesoDianteira}% Diant / ${trasPct}% Tras`);
    setText('txt-telemetriaModo', `${setup.estiloPilotagem}${setup.usoUrbano ? ' • Urbano' : ' • Pista'}`);

    const equivPot = setup.unidadePotencia === 'kW'
        ? `≈ ${(setup.potencia * 1.35962).toFixed(0)} cv`
        : `≈ ${(setup.potencia / 1.35962).toFixed(0)} kW`;
    setText('txt-equivPotencia', equivPot);

    const equivTorq = setup.unidadeTorque === 'Nm'
        ? `≈ ${(setup.torque / 9.80665).toFixed(1)} kgfm`
        : `≈ ${(setup.torque * 9.80665).toFixed(0)} Nm`;
    setText('txt-equivTorque', equivTorq);

    setText('txt-diffDiantAcel', `${setup.diffDiantAcel}%`);
    setText('txt-diffDiantDesac', `${setup.diffDiantDesac}%`);
    setText('txt-diffTrasAcel', `${setup.diffTrasAcel}%`);
    setText('txt-diffTrasDesac', `${setup.diffTrasDesac}%`);
    setText('txt-diffCentro', `${100 - setup.diffCentro}% Diant / ${setup.diffCentro}% Tras`);

    setDisplay('bloco-diff-diant', setup.transmissao === 'FWD' || setup.transmissao === 'AWD');
    setDisplay('bloco-diff-tras', setup.transmissao === 'RWD' || setup.transmissao === 'AWD');
    setDisplay('bloco-diff-centro', setup.transmissao === 'AWD');

    setText('txt-pneuDianteiro', `${setup.pneuDianteiro.toFixed(2)} Bar`);
    setText('txt-pneuTraseiro', `${setup.pneuTraseiro.toFixed(2)} Bar`);
    setText('txt-camberDianteiro', `${setup.camberDianteiro.toFixed(1)}°`);
    setText('txt-camberTraseiro', `${setup.camberTraseiro.toFixed(1)}°`);
    setText('txt-toeDianteiro', `${setup.toeDianteiro >= 0 ? '+' : ''}${setup.toeDianteiro.toFixed(2)}°`);
    setText('txt-toeTraseiro', `${setup.toeTraseiro >= 0 ? '+' : ''}${setup.toeTraseiro.toFixed(2)}°`);
    setText('txt-casterDianteiro', `${setup.casterDianteiro.toFixed(1)}°`);
    setText('txt-molaDianteira', `${setup.molaDianteira.toFixed(1)} N/mm`);
    setText('txt-molaTraseira', `${setup.molaTraseira.toFixed(1)} N/mm`);
    setText('txt-arbDianteira', setup.arbDianteira.toFixed(1));
    setText('txt-arbTraseira', setup.arbTraseira.toFixed(1));
    setText('txt-alturaDianteira', `${setup.alturaDianteira.toFixed(1)} cm`);
    setText('txt-alturaTraseira', `${setup.alturaTraseira.toFixed(1)} cm`);
    setText('txt-retornoDianteiro', setup.retornoDianteiro.toFixed(1));
    setText('txt-retornoTraseiro', setup.retornoTraseiro.toFixed(1));
    setText('txt-compDianteira', setup.compDianteira.toFixed(1));
    setText('txt-compTraseira', setup.compTraseira.toFixed(1));
    setText('txt-aeroDianteira', `${setup.aeroDianteira.toFixed(0)} kgf`);
    setText('txt-aeroTraseira', `${setup.aeroTraseira.toFixed(0)} kgf`);
    setText('txt-freioBalanco', `${setup.freioBalanco.toFixed(0)}%`);
    setText('txt-freioPressao', `${setup.freioPressao.toFixed(0)}%`);

    setText('garagem-resumo-setup-atual', `Veículo ativo: ${setup.nomeCarro} | Modalidade: ${setup.estiloPilotagem} | Molas: ${setup.molaDianteira.toFixed(1)}/${setup.molaTraseira.toFixed(1)} | Aero: ${setup.aeroDianteira.toFixed(0)}/${setup.aeroTraseira.toFixed(0)} kgf`);

    // Campos desativados no painel mostram o estado em vez do valor
    CAMPOS_PAINEL_TUNING.forEach(id => {
        const el = $('txt-' + id);
        if (!el) return;
        const desativado = camposDesativados.has(id);
        if (desativado) el.textContent = 'Desativado';
        el.classList.toggle('text-neutral-500', desativado);
        el.classList.toggle('text-white', !desativado);
    });
}

// ==========================================
// 3. RENDERIZAÇÃO DO COCKPIT & DIAGRAMAS AUTOMOTIVOS CAD DETALHADOS
// ==========================================
function renderizarCockpit(s, c, resDiag) {
    const nomeExibicao = s.nomeCarro || (carroAtivo && carroAtivo.nome) || 'Veículo em Bancada';

    const brandLogoHero = $('hero-car-logo');
    if (brandLogoHero && typeof BrandLogos !== 'undefined') {
        brandLogoHero.innerHTML = BrandLogos.renderBadge(nomeExibicao, 'lg');
    }
    setText('hero-car-nome', nomeExibicao);
    setText('hero-car-specs', `${s.potencia} ${s.unidadePotencia} (~${(s.potencia * (s.unidadePotencia === 'kW' ? 1.35962 : 1)).toFixed(0)} cv) • ${s.torque} ${s.unidadeTorque} • ${s.transmissao} • ${s.peso} kg`);

    // Score de Saúde (Cores funcionais: Verde >= 85, Amarelo >= 65, Vermelho < 65)
    const scoreVal = resDiag ? resDiag.scoreFinal : 95;
    const heroScoreEl = $('hero-score-num');
    if (heroScoreEl) {
        heroScoreEl.innerText = scoreVal;
        heroScoreEl.className = `text-3xl font-black font-mono ${scoreVal >= 85 ? 'text-emerald-400' : (scoreVal >= 65 ? 'text-amber-400' : 'text-red-400')}`;
    }

    const badgeHealthHeader = $('badge-health-score-header');
    if (badgeHealthHeader) {
        badgeHealthHeader.innerText = `${scoreVal} pts`;
        badgeHealthHeader.className = `px-2.5 py-0.5 rounded text-xs font-mono font-bold border ${scoreVal >= 85 ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400' : (scoreVal >= 65 ? 'bg-amber-950/60 border-amber-500/40 text-amber-400' : 'bg-red-950/60 border-red-500/40 text-red-400')}`;
    }

    if (c) {
        const tracaoEficiencia = Math.min(100, Math.max(15, (1 / Math.max(0.75, c.ratioTracao || 1)) * 100));
        const penGripTempo = tracaoEficiencia < 85 ? ((85 - tracaoEficiencia) * 0.006) : 0;
        const tempo0a97 = ((s.acel0a97 || 1.750) + penGripTempo).toFixed(3);
        const tempo0a161 = ((s.acel0a161 || 3.567) + penGripTempo * 1.6 + (c.downfTotal > 320 ? 0.04 : 0)).toFixed(3);
        const gAltaVel = (c.mu + (c.downfTotal / s.peso) * 0.85).toFixed(2);

        setText('m-tempo-0a97', `${tempo0a97}s`);
        setText('m-tempo-0a161', `${tempo0a161}s`);
        setText('m-vel-maxima', `${s.velocidadeMaxima} km/h`);
        setText('m-grip-mecanico', `${c.mu.toFixed(2)} G`);
        setText('m-grip-altavel', `${gAltaVel} G`);
        setText('m-downforce', `${c.downfTotal.toFixed(0)} kgf`);

        const elTracao = $('m-eficiencia-tracao');
        if (elTracao) {
            elTracao.innerText = `${tracaoEficiencia.toFixed(0)}%`;
            elTracao.className = `text-base font-bold font-mono ${tracaoEficiencia >= 85 ? 'text-emerald-400' : (tracaoEficiencia >= 65 ? 'text-amber-400' : 'text-red-400')}`;
        }

        // Comportamento em Curva (status funcional)
        const alvoRoll = (s.transmissao === 'AWD' && c.fracDiant > 0.52) ? (c.fracDiant - 0.06) : c.fracDiant;
        const deltaBalanco = c.propRollDiant - alvoRoll;
        let comportamento = 'Neutro Equilibrado';
        let corComp = 'text-emerald-400';
        let posBarraCurva = 50;
        if (deltaBalanco > 0.06) { comportamento = 'Tendência Subesterço'; corComp = 'text-amber-400'; posBarraCurva = 72; }
        if (deltaBalanco > 0.15) { comportamento = 'Subesterço Severo'; corComp = 'text-red-400'; posBarraCurva = 88; }
        if (deltaBalanco < -0.06) { comportamento = 'Tendência Sobreesterço'; corComp = 'text-amber-400'; posBarraCurva = 28; }
        if (deltaBalanco < -0.15) { comportamento = 'Sobreesterço Crítico'; corComp = 'text-red-400'; posBarraCurva = 12; }

        const txtComp = $('txt-comportamento-curva');
        if (txtComp) {
            txtComp.innerText = comportamento;
            txtComp.className = `text-xs font-bold block ${corComp}`;
        }
        const pinoCurva = $('pino-balanco-curva');
        if (pinoCurva) pinoCurva.style.left = `${posBarraCurva}%`;
    }

    renderizarBlueprintsSvg(s, c);
}

/**
 * Renderiza 4 diagramas técnicos automotivos de alta precisão vetorial (nível CAD/Engenharia)
 * com múltiplos componentes mecânicos reconhecíveis, pontos de fixação, cortes técnicos e resposta proporcional aos parâmetros.
 */
function renderizarBlueprintsSvg(s, c) {
    const container = $('diagramas-blueprint-svg');
    if (!container) return;

    const l = window.limitesAtuais || {};
    const pctRange = (val, min, max) => {
        if (max === undefined || min === undefined || max <= min) return 50;
        return Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100));
    };

    const camberF = s.camberDianteiro || 0;
    const camberR = s.camberTraseiro || 0;
    const toeF = s.toeDianteiro || 0;
    const toeR = s.toeTraseiro || 0;
    const caster = s.casterDianteiro || 6.2;

    const pctAltF = pctRange(s.alturaDianteira, l.alturaDiantMin ?? 12.1, l.alturaDiantMax ?? 14.8);
    const pctAltR = pctRange(s.alturaTraseira, l.alturaTrasMin ?? 10.8, l.alturaTrasMax ?? 13.5);
    const pctMolaF = pctRange(s.molaDianteira, l.molaDiantMin ?? 59.1, l.molaDiantMax ?? 295.5);
    const pctMolaR = pctRange(s.molaTraseira, l.molaTrasMin ?? 59.1, l.molaTrasMax ?? 295.5);
    const pctAeroF = pctRange(s.aeroDianteira, l.aeroDiantMin ?? 94, l.aeroDiantMax ?? 179);
    const pctAeroR = pctRange(s.aeroTraseira, l.aeroTrasMin ?? 112, l.aeroTrasMax ?? 219);
    const rakeCm = (s.alturaTraseira - s.alturaDianteira).toFixed(2);

    // Status funcional do Camber (Verde quando próximo ao ideal p/ G lateral, Amarelo/Vermelho fora)
    const camberIdealF = -(s.gLateral || 1.3) * 1.35;
    const erroCamberF = Math.abs(camberF - camberIdealF);
    const corStatusCamber = erroCamberF <= 0.8 ? '#22c55e' : (erroCamberF <= 1.6 ? '#eab308' : '#ef4444');

    // Deslocamentos geométricos reais para o Diagrama 2 (Perfil Lateral e Rake)
    const offsetYFront = (50 - pctAltF) * 0.14; // +baixa = maior Y
    const offsetYRear = (50 - pctAltR) * 0.14;
    const pitchDeg = ((offsetYRear - offsetYFront) * 0.35).toFixed(2);
    const cgX = 135 + ((100 - (s.pesoDianteira || 55)) / 100) * 235;

    // Curso de pistão e espiras para o Diagrama 3
    const cursoCompD = Math.min(28, Math.max(4, (s.compDianteira / (l.compMax || 20)) * 28));
    const cursoRetD = Math.min(28, Math.max(4, (s.retornoDianteiro / (l.retornoMax || 20)) * 28));
    const cursoCompT = Math.min(28, Math.max(4, (s.compTraseira / (l.compMax || 20)) * 28));
    const cursoRetT = Math.min(28, Math.max(4, (s.retornoTraseiro / (l.retornoMax || 20)) * 28));
    const ratioD = s.retornoDianteiro > 0 ? (s.compDianteira / s.retornoDianteiro) : 0.55;
    const corStatusAmort = (ratioD >= 0.42 && ratioD <= 0.72) ? '#22c55e' : '#eab308';

    // Posição do motor e fluxos de tração para o Diagrama 4
    const motorPosX = s.posicaoMotor === 'Traseiro' ? 372 : (s.posicaoMotor === 'Central' ? 275 : 122);
    const splitFront = s.transmissao === 'FWD' ? 100 : (s.transmissao === 'RWD' ? 0 : (100 - s.diffCentro));
    const splitRear = s.transmissao === 'RWD' ? 100 : (s.transmissao === 'FWD' ? 0 : s.diffCentro);
    const deltaBias = c ? Math.abs(s.freioBalanco - c.biasIdeal) : 0;
    const corStatusFreio = deltaBias <= 6 ? '#22c55e' : (deltaBias <= 12 ? '#eab308' : '#ef4444');

    container.innerHTML = `
        <!-- DIAGRAMA 1: GEOMETRIA DE SUSPENSÃO DUPLO-A, CAMBAGEM, CONVERGÊNCIA (TOE) E CASTER -->
        <div onclick="navegarPara('tuning'); mudarAbaTuning('alinhamento')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navegarPara('tuning');mudarAbaTuning('alinhamento');}" role="button" tabindex="0" aria-label="Abrir bancada de geometria de alinhamento e cambagem" class="cursor-pointer glass-panel p-4 rounded-xl hover:border-neutral-500 transition-all">
            <div class="flex items-center justify-between mb-2.5 border-b border-neutral-800 pb-2">
                <div>
                    <span class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <i data-lucide="compass" class="w-3.5 h-3.5 text-neutral-400"></i> 1. Geometria de Suspensão Duplo-A &amp; Alinhamento
                    </span>
                    <span class="text-[10px] font-mono text-neutral-400">Corte Frontal do Eixo (Cambagem/Braços/Coilover) + Planta Superior (Toe/Caster)</span>
                </div>
                <span class="text-[10px] font-mono bg-neutral-900 text-neutral-200 px-2 py-0.5 rounded border border-neutral-700">Calibrar →</span>
            </div>

            <svg id="svg-blueprint-alinhamento" role="img" aria-labelledby="svg-alinhamento-title svg-alinhamento-desc" viewBox="0 0 520 210" class="w-full h-52 bg-[#0c0c0c] rounded-lg border border-neutral-800">
                <title id="svg-alinhamento-title">Diagrama Técnico de Suspensão Duplo-A e Alinhamento</title>
                <desc id="svg-alinhamento-desc">Corte frontal dos braços articulados, torre coilover, ângulo de cambagem e planta superior de convergência toe e caster.</desc>
                <defs>
                    <pattern id="cad-grid-1" width="16" height="16" patternUnits="userSpaceOnUse">
                        <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#181818" stroke-width="0.7"/>
                    </pattern>
                    <linearGradient id="tire-grad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stop-color="#171717"/>
                        <stop offset="50%" stop-color="#2a2a2a"/>
                        <stop offset="100%" stop-color="#171717"/>
                    </linearGradient>
                    <linearGradient id="metal-arm" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#737373"/>
                        <stop offset="100%" stop-color="#383838"/>
                    </linearGradient>
                </defs>
                <rect width="520" height="210" fill="url(#cad-grid-1)" />

                <!-- Divisória Central entre Vista Frontal e Planta Superior -->
                <line x1="272" y1="8" x2="272" y2="202" stroke="#2e2e2e" stroke-dasharray="4,3" stroke-width="1" />

                <!-- ================= ESQUERDA: VISTA FRONTAL DE SUSPENSÃO DUPLO-A (EIXO DIANTEIRO) ================= -->
                <text x="136" y="16" fill="#d4d4d4" font-size="9" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">CORTE FRONTAL — SUSPENSÃO &amp; CAMBAGEM (${camberF.toFixed(1)}° D | ${camberR.toFixed(1)}° T)</text>

                <!-- Plano de Solo Asfáltico e Hachura -->
                <line x1="14" y1="172" x2="258" y2="172" stroke="#525252" stroke-width="1.5" />
                <path d="M 20,172 L 14,179 M 40,172 L 34,179 M 60,172 L 54,179 M 80,172 L 74,179 M 100,172 L 94,179 M 120,172 L 114,179 M 140,172 L 134,179 M 160,172 L 154,179 M 180,172 L 174,179 M 200,172 L 194,179 M 220,172 L 214,179 M 240,172 L 234,179" stroke="#303030" stroke-width="1" />

                <!-- Subchassi Estrutural Central (Crossmember) & Caixa de Direção -->
                <path d="M 96,118 L 176,118 L 184,136 L 168,144 L 104,144 L 88,136 Z" fill="#1f1f1f" stroke="#737373" stroke-width="1.5" />
                <rect x="108" y="123" width="56" height="10" rx="2" fill="#141414" stroke="#525252" stroke-width="1" />
                <!-- Buchas de Fixação do Subchassi (4 pontos) -->
                <circle cx="96" cy="112" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1.5" />
                <circle cx="176" cy="112" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1.5" />
                <circle cx="94" cy="140" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1.5" />
                <circle cx="178" cy="140" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1.5" />
                <!-- Torres do Chassi (Shock Towers) -->
                <path d="M 78,56 L 98,56 L 102,118 L 88,118 Z" fill="#181818" stroke="#404040" stroke-width="1.2" />
                <path d="M 174,56 L 194,56 L 184,118 L 170,118 Z" fill="#181818" stroke="#404040" stroke-width="1.2" />
                <!-- Barra Anti-Torção Superior (Strut Bar) -->
                <path d="M 84,58 L 188,58 L 188,63 L 84,63 Z" fill="#2e2e2e" stroke="#a3a3a3" stroke-width="1" />

                <!-- Conjunto Esquerdo (Braços Duplo-A, Coilover, Manga de Eixo, Disco e Pneu) -->
                <!-- Coilover Esquerdo (Corpo + Haste + Mola Helicoidal) -->
                <line x1="88" y1="60" x2="66" y2="132" stroke="#525252" stroke-width="5" stroke-linecap="round" />
                <line x1="88" y1="60" x2="77" y2="96" stroke="#d4d4d4" stroke-width="2.5" />
                <path d="M 81,68 L 91,73 L 77,78 L 88,83 L 74,88 L 85,93 L 71,98 L 82,103 L 68,108 L 78,113" fill="none" stroke="#e5e5e5" stroke-width="2" stroke-linejoin="round" />
                <!-- Braço Superior Esquerdo (Upper Wishbone) -->
                <path d="M 96,112 L 54,102 L 54,106 L 96,115 Z" fill="url(#metal-arm)" stroke="#a3a3a3" stroke-width="1" />
                <!-- Braço Inferior Esquerdo (Lower Control Arm) -->
                <path d="M 94,140 L 48,144 L 48,149 L 94,145 Z" fill="url(#metal-arm)" stroke="#d4d4d4" stroke-width="1.2" />
                <!-- Barra de Direção (Tie Rod) com Coifa -->
                <line x1="108" y1="128" x2="54" y2="128" stroke="#737373" stroke-width="2" stroke-dasharray="2,1" />

                <!-- Roda/Pneu/Freio Esquerdo com Rotação de Cambagem Real -->
                <line x1="42" y1="68" x2="42" y2="172" stroke="#404040" stroke-dasharray="3,2" stroke-width="1" />
                <g transform="translate(42, 126) rotate(${-camberF * 3.8})">
                    <!-- Manga de Eixo (Upright) e Pivôs Esféricos -->
                    <path d="M 8,-24 L 14,-22 L 12,20 L 6,22 Z" fill="#525252" stroke="#d4d4d4" stroke-width="1" />
                    <circle cx="11" cy="-22" r="2.8" fill="#e5e5e5" />
                    <circle cx="9" cy="20" r="2.8" fill="#e5e5e5" />
                    <!-- Disco de Freio Ventilado e Pinça (visível na parte interna da roda) -->
                    <rect x="3" y="-26" width="4" height="52" rx="1" fill="#a3a3a3" stroke="#262626" stroke-width="0.8" />
                    <rect x="5" y="-14" width="5" height="20" rx="1" fill="#d4d4d4" stroke="#171717" stroke-width="0.8" />
                    <!-- Pneu Perfil Técnico com Sulcos e Ombros -->
                    <rect x="-15" y="-44" width="22" height="88" rx="4" fill="url(#tire-grad)" stroke="#d4d4d4" stroke-width="1.5" />
                    <!-- Sulcos Longitudinais da Banda de Rodagem -->
                    <line x1="-10" y1="-42" x2="-10" y2="42" stroke="#0a0a0a" stroke-width="1.5" />
                    <line x1="-4" y1="-42" x2="-4" y2="42" stroke="#0a0a0a" stroke-width="1.5" />
                    <line x1="2" y1="-42" x2="2" y2="42" stroke="#0a0a0a" stroke-width="1.5" />
                    <!-- Entalhes Transversais (Tread Blocks) -->
                    <path d="M -14,-32 L 6,-32 M -14,-20 L 6,-20 M -14,-8 L 6,-8 M -14,4 L 6,4 M -14,16 L 6,16 M -14,28 L 6,28" stroke="#141414" stroke-width="1.2" />
                    <!-- Eixo Vertical da Roda -->
                    <line x1="-4" y1="-52" x2="-4" y2="50" stroke="${corStatusCamber}" stroke-width="1.2" stroke-dasharray="2,2" />
                </g>
                <!-- Barra de Contato Térmico com o Solo Esquerda -->
                <rect x="25" y="172" width="26" height="3" fill="${corStatusCamber}" />

                <!-- Conjunto Direito (Simétrico) -->
                <line x1="184" y1="60" x2="206" y2="132" stroke="#525252" stroke-width="5" stroke-linecap="round" />
                <line x1="184" y1="60" x2="195" y2="96" stroke="#d4d4d4" stroke-width="2.5" />
                <path d="M 191,68 L 181,73 L 195,78 L 184,83 L 198,88 L 187,93 L 201,98 L 190,103 L 204,108 L 194,113" fill="none" stroke="#e5e5e5" stroke-width="2" stroke-linejoin="round" />
                <path d="M 176,112 L 218,102 L 218,106 L 176,115 Z" fill="url(#metal-arm)" stroke="#a3a3a3" stroke-width="1" />
                <path d="M 178,140 L 224,144 L 224,149 L 178,145 Z" fill="url(#metal-arm)" stroke="#d4d4d4" stroke-width="1.2" />
                <line x1="164" y1="128" x2="218" y2="128" stroke="#737373" stroke-width="2" stroke-dasharray="2,1" />

                <line x1="230" y1="68" x2="230" y2="172" stroke="#404040" stroke-dasharray="3,2" stroke-width="1" />
                <g transform="translate(230, 126) rotate(${camberF * 3.8})">
                    <path d="M -8,-24 L -14,-22 L -12,20 L -6,22 Z" fill="#525252" stroke="#d4d4d4" stroke-width="1" />
                    <circle cx="-11" cy="-22" r="2.8" fill="#e5e5e5" />
                    <circle cx="-9" cy="20" r="2.8" fill="#e5e5e5" />
                    <rect x="-7" y="-26" width="4" height="52" rx="1" fill="#a3a3a3" stroke="#262626" stroke-width="0.8" />
                    <rect x="-10" y="-14" width="5" height="20" rx="1" fill="#d4d4d4" stroke="#171717" stroke-width="0.8" />
                    <rect x="-7" y="-44" width="22" height="88" rx="4" fill="url(#tire-grad)" stroke="#d4d4d4" stroke-width="1.5" />
                    <line x1="-2" y1="-42" x2="-2" y2="42" stroke="#0a0a0a" stroke-width="1.5" />
                    <line x1="4" y1="-42" x2="4" y2="42" stroke="#0a0a0a" stroke-width="1.5" />
                    <line x1="10" y1="-42" x2="10" y2="42" stroke="#0a0a0a" stroke-width="1.5" />
                    <path d="M -6,-32 L 14,-32 M -6,-20 L 14,-20 M -6,-8 L 14,-8 M -6,4 L 14,4 M -6,16 L 14,16 M -6,28 L 14,28" stroke="#141414" stroke-width="1.2" />
                    <line x1="4" y1="-52" x2="4" y2="50" stroke="${corStatusCamber}" stroke-width="1.2" stroke-dasharray="2,2" />
                </g>
                <rect x="221" y="172" width="26" height="3" fill="${corStatusCamber}" />

                <text x="136" y="196" fill="#a3a3a3" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="middle">Pressão: ${s.pneuDianteiro.toFixed(2)} / ${s.pneuTraseiro.toFixed(2)} Bar • Ref. Lat: ${s.gLateral}G</text>

                <!-- ================= DIREITA: PLANTA SUPERIOR DE TOE & ÂNGULO DE CASTER ================= -->
                <text x="396" y="16" fill="#d4d4d4" font-size="9" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">PLANTA DE CONVERGÊNCIA (TOE) &amp; CASTER</text>

                <!-- Eixo Dianteiro em Vista Superior (x: 335, y: 68) -->
                <line x1="305" y1="68" x2="385" y2="68" stroke="#525252" stroke-width="3" />
                <rect x="327" y="63" width="36" height="10" rx="2" fill="#262626" stroke="#a3a3a3" stroke-width="1" />
                <!-- Roda Diant Esq (Toe) -->
                <g transform="translate(302, 68) rotate(${toeF * 6.5})">
                    <rect x="-8" y="-20" width="16" height="40" rx="3" fill="#1f1f1f" stroke="#e5e5e5" stroke-width="1.4" />
                    <line x1="-3" y1="-18" x2="-3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                    <line x1="3" y1="-18" x2="3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                    <line x1="0" y1="-30" x2="0" y2="-20" stroke="#3b82f6" stroke-width="1.2" stroke-dasharray="2,2" />
                </g>
                <!-- Roda Diant Dir (Toe) -->
                <g transform="translate(388, 68) rotate(${-toeF * 6.5})">
                    <rect x="-8" y="-20" width="16" height="40" rx="3" fill="#1f1f1f" stroke="#e5e5e5" stroke-width="1.4" />
                    <line x1="-3" y1="-18" x2="-3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                    <line x1="3" y1="-18" x2="3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                    <line x1="0" y1="-30" x2="0" y2="-20" stroke="#3b82f6" stroke-width="1.2" stroke-dasharray="2,2" />
                </g>
                <text x="345" y="102" fill="#d4d4d4" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Toe Diant: ${toeF >= 0 ? '+' : ''}${toeF.toFixed(2)}°</text>

                <!-- Eixo Traseiro em Vista Superior (x: 335, y: 146) -->
                <line x1="305" y1="146" x2="385" y2="146" stroke="#525252" stroke-width="3" />
                <rect x="331" y="140" width="28" height="12" rx="2" fill="#262626" stroke="#a3a3a3" stroke-width="1" />
                <line x1="345" y1="73" x2="345" y2="140" stroke="#404040" stroke-width="2" stroke-dasharray="3,2" />
                <!-- Roda Tras Esq (Toe) -->
                <g transform="translate(302, 146) rotate(${toeR * 6.5})">
                    <rect x="-8" y="-20" width="16" height="40" rx="3" fill="#1f1f1f" stroke="#d4d4d4" stroke-width="1.4" />
                    <line x1="-3" y1="-18" x2="-3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                    <line x1="3" y1="-18" x2="3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                </g>
                <!-- Roda Tras Dir (Toe) -->
                <g transform="translate(388, 146) rotate(${-toeR * 6.5})">
                    <rect x="-8" y="-20" width="16" height="40" rx="3" fill="#1f1f1f" stroke="#d4d4d4" stroke-width="1.4" />
                    <line x1="-3" y1="-18" x2="-3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                    <line x1="3" y1="-18" x2="3" y2="18" stroke="#0a0a0a" stroke-width="1.2" />
                </g>
                <text x="345" y="180" fill="#d4d4d4" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Toe Tras: ${toeR >= 0 ? '+' : ''}${toeR.toFixed(2)}°</text>

                <!-- Diagrama Lateral do Pino Mestre / Caster (x: 462, y: 112) -->
                <circle cx="462" cy="128" r="32" fill="#141414" stroke="#737373" stroke-width="2" />
                <circle cx="462" cy="128" r="21" fill="none" stroke="#a3a3a3" stroke-width="1.2" />
                <circle cx="462" cy="128" r="5" fill="#e5e5e5" />
                <line x1="462" y1="62" x2="462" y2="168" stroke="#404040" stroke-width="1" stroke-dasharray="3,2" />
                <g transform="translate(462, 128) rotate(${caster * 2.4})">
                    <line x1="0" y1="-56" x2="0" y2="28" stroke="#f5f5f5" stroke-width="2.2" />
                    <circle cx="0" cy="-46" r="3.5" fill="#171717" stroke="#f5f5f5" stroke-width="1.5" />
                    <circle cx="0" cy="16" r="3" fill="#22c55e" />
                </g>
                <text x="462" y="180" fill="#f5f5f5" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Caster: +${caster.toFixed(1)}°</text>
                <text x="396" y="196" fill="#a3a3a3" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="middle">Avanço de Pino Mestre (Trail Dinâmico)</text>
            </svg>
        </div>

        <!-- DIAGRAMA 2: PERFIL LATERAL TÉCNICO DO VEÍCULO, SUSPENSÃO, CENTRO DE MASSA E RAKE -->
        <div onclick="navegarPara('tuning'); mudarAbaTuning('suspensao')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navegarPara('tuning');mudarAbaTuning('suspensao');}" role="button" tabindex="0" aria-label="Abrir bancada de molas, barras estabilizadoras e altura do chassi" class="cursor-pointer glass-panel p-4 rounded-xl hover:border-neutral-500 transition-all">
            <div class="flex items-center justify-between mb-2.5 border-b border-neutral-800 pb-2">
                <div>
                    <span class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <i data-lucide="arrow-up-down" class="w-3.5 h-3.5 text-neutral-400"></i> 2. Perfil Técnico Lateral, Curso de Suspensão &amp; Rake
                    </span>
                    <span class="text-[10px] font-mono text-neutral-400">Silhueta Estrutural em Corte, Centro de Gravidade (CG) e Alturas Livres em Tempo Real</span>
                </div>
                <span class="text-[10px] font-mono bg-neutral-900 text-neutral-200 px-2 py-0.5 rounded border border-neutral-700">Calibrar →</span>
            </div>

            <svg id="svg-blueprint-suspensao" role="img" aria-labelledby="svg-suspensao-title svg-suspensao-desc" viewBox="0 0 520 210" class="w-full h-52 bg-[#0c0c0c] rounded-lg border border-neutral-800">
                <title id="svg-suspensao-title">Diagrama Técnico de Perfil Lateral, Rake e Centro de Gravidade</title>
                <desc id="svg-suspensao-desc">Silhueta do veículo esportivo com curso dinâmico das molas dianteiras e traseiras, inclinação de rake e marcador de centro de gravidade.</desc>
                <rect width="520" height="210" fill="url(#cad-grid-1)" />

                <text x="260" y="16" fill="#d4d4d4" font-size="9" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">ELEVAÇÃO LATERAL — MOLAS (${s.molaDianteira.toFixed(1)} / ${s.molaTraseira.toFixed(1)} N/mm) • ARB (${s.arbDianteira.toFixed(1)} / ${s.arbTraseira.toFixed(1)})</text>

                <!-- Plano de Pista e Cotas de Entre-Eixos -->
                <line x1="20" y1="168" x2="500" y2="168" stroke="#525252" stroke-width="1.5" />
                <line x1="128" y1="168" x2="128" y2="184" stroke="#404040" stroke-width="1" />
                <line x1="392" y1="168" x2="392" y2="184" stroke="#404040" stroke-width="1" />
                <line x1="128" y1="178" x2="392" y2="178" stroke="#404040" stroke-width="1" stroke-dasharray="3,2" />

                <!-- Carroceria Completa em Corte Técnico com Pitch/Rake e Altura Dinâmica -->
                <g transform="translate(0, ${(offsetYFront + offsetYRear) * 0.5}) rotate(${pitchDeg}, 260, 125)">
                    <!-- Assoalho Plano, Splitter Frontal e Difusor Traseiro (Plano de Rake) -->
                    <path d="M 34,148 L 88,148 L 96,144 L 160,144 L 358,144 L 366,147 L 430,147 L 478,136 L 478,142 L 432,151 L 34,151 Z" fill="#262626" stroke="#a3a3a3" stroke-width="1.2" />

                    <!-- Silhueta Externa Detalhada do Sedã Esportivo (Audi RS 3 8V.2) -->
                    <path d="M 38,148
                             L 42,122
                             Q 45,108 62,103
                             L 142,92
                             L 212,56
                             Q 265,50 328,56
                             L 398,86
                             L 458,92
                             Q 472,94 474,110
                             L 476,136
                             L 432,146
                             A 42,42 0 0 0 352,146
                             L 168,146
                             A 42,42 0 0 0 88,146
                             Z"
                          fill="#171717" stroke="#e5e5e5" stroke-width="1.8" stroke-linejoin="round" />

                    <!-- Asa Traseira Ajustável GT & Endplate -->
                    <path d="M 442,88 L 452,66 L 460,66 L 452,89 Z" fill="#404040" stroke="#a3a3a3" stroke-width="1" />
                    <path d="M 436,64 L 478,69 L 476,73 L 435,68 Z" fill="#d4d4d4" stroke="#ffffff" stroke-width="1" />

                    <!-- Área Enviezada de Janelas (Greenhouse), Colunas B/C e Linha Tornado -->
                    <path d="M 154,91 L 216,61 Q 265,56 322,61 L 378,86 L 268,89 Z" fill="#0f0f0f" stroke="#737373" stroke-width="1.2" />
                    <line x1="268" y1="59" x2="266" y2="140" stroke="#525252" stroke-width="1.2" />
                    <line x1="162" y1="91" x2="166" y2="140" stroke="#525252" stroke-width="1.2" />
                    <line x1="58" y1="108" x2="466" y2="101" stroke="#525252" stroke-width="1" stroke-dasharray="6,2" />

                    <!-- Farol Matrix LED Frontal, Grade Colmeia e Lanterna Traseira -->
                    <path d="M 43,115 L 68,111 L 64,119 L 42,121 Z" fill="#d4d4d4" />
                    <path d="M 40,126 L 58,126 L 56,143 L 39,143 Z" fill="#0a0a0a" stroke="#737373" stroke-width="1" />
                    <path d="M 456,96 L 474,98 L 473,107 L 454,104 Z" fill="#a3a3a3" />

                    <!-- Corte Raio-X das Torres de Suspensão e Molas Dianteira / Traseira -->
                    <rect x="118" y="84" width="20" height="44" rx="2" fill="#0d0d0d" stroke="#525252" stroke-width="1" />
                    <line x1="128" y1="86" x2="128" y2="136" stroke="#737373" stroke-width="3" />
                    <path d="M 122,92 L 134,96 L 122,100 L 134,104 L 122,108 L 134,112 L 122,116 L 134,120" fill="none" stroke="#f5f5f5" stroke-width="1.8" />

                    <rect x="382" y="84" width="20" height="44" rx="2" fill="#0d0d0d" stroke="#525252" stroke-width="1" />
                    <line x1="392" y1="86" x2="392" y2="136" stroke="#737373" stroke-width="3" />
                    <path d="M 386,92 L 398,96 L 386,100 L 398,104 L 386,108 L 398,112 L 386,116 L 398,120" fill="none" stroke="#f5f5f5" stroke-width="1.8" />

                    <!-- Símbolo Técnico de Centro de Gravidade (CG) proporcional ao pesoDianteira -->
                    <g transform="translate(${cgX}, 116)">
                        <circle cx="0" cy="0" r="8" fill="#0a0a0a" stroke="#f5f5f5" stroke-width="1.5" />
                        <path d="M 0,-8 A 8,8 0 0 1 8,0 L 0,0 Z" fill="#f5f5f5" />
                        <path d="M 0,8 A 8,8 0 0 1 -8,0 L 0,0 Z" fill="#f5f5f5" />
                        <text x="0" y="-12" fill="#f5f5f5" font-size="7.5" font-family="JetBrains Mono, monospace" text-anchor="middle">CG (${s.pesoDianteira}% D)</text>
                    </g>
                </g>

                <!-- Conjunto de Roda, Pneu, Disco Perfurado e Pinça Dianteira (x: 128, y: 134) -->
                <g transform="translate(128, 134)">
                    <circle cx="0" cy="0" r="34" fill="#141414" stroke="#d4d4d4" stroke-width="2" />
                    <circle cx="0" cy="0" r="25" fill="#0a0a0a" stroke="#a3a3a3" stroke-width="1.5" />
                    <!-- Disco de Freio Perfurado e Pinça de 6 Êmbolos -->
                    <circle cx="0" cy="0" r="19" fill="#262626" stroke="#737373" stroke-width="1.2" />
                    <circle cx="0" cy="0" r="14" fill="none" stroke="#525252" stroke-dasharray="2,3" stroke-width="2" />
                    <path d="M -18,-10 L -10,-18 L -6,-6 L -14,4 Z" fill="#e5e5e5" stroke="#0a0a0a" stroke-width="1" />
                    <!-- 10 Raios Técnicos da Roda -->
                    <path d="M 0,-25 L 0,25 M -25,0 L 25,0 M -17,-17 L 17,17 M -17,17 L 17,-17" stroke="#d4d4d4" stroke-width="1.8" />
                    <circle cx="0" cy="0" r="6" fill="#171717" stroke="#f5f5f5" stroke-width="1.5" />
                </g>

                <!-- Conjunto de Roda, Pneu, Disco Perfurado e Pinça Traseira (x: 392, y: 134) -->
                <g transform="translate(392, 134)">
                    <circle cx="0" cy="0" r="34" fill="#141414" stroke="#d4d4d4" stroke-width="2" />
                    <circle cx="0" cy="0" r="25" fill="#0a0a0a" stroke="#a3a3a3" stroke-width="1.5" />
                    <circle cx="0" cy="0" r="17" fill="#262626" stroke="#737373" stroke-width="1.2" />
                    <circle cx="0" cy="0" r="12" fill="none" stroke="#525252" stroke-dasharray="2,3" stroke-width="2" />
                    <path d="M 10,-16 L 17,-8 L 13,4 L 6,-6 Z" fill="#d4d4d4" stroke="#0a0a0a" stroke-width="1" />
                    <path d="M 0,-25 L 0,25 M -25,0 L 25,0 M -17,-17 L 17,17 M -17,17 L 17,-17" stroke="#d4d4d4" stroke-width="1.8" />
                    <circle cx="0" cy="0" r="6" fill="#171717" stroke="#f5f5f5" stroke-width="1.5" />
                </g>

                <!-- Linha de Referência Dinâmica de Rake (Assoalho) -->
                <line x1="90" y1="${156 + offsetYFront}" x2="430" y2="${156 + offsetYRear}" stroke="#3b82f6" stroke-width="1.5" stroke-dasharray="5,3" />

                <text x="128" y="196" fill="#f5f5f5" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="middle">Alt. Diant: ${s.alturaDianteira.toFixed(1)} cm</text>
                <text x="260" y="196" fill="#a3a3a3" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="middle">Rake: ${rakeCm >= 0 ? '+' : ''}${rakeCm} cm (${pitchDeg}°)</text>
                <text x="392" y="196" fill="#f5f5f5" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="middle">Alt. Tras: ${s.alturaTraseira.toFixed(1)} cm</text>
            </svg>
        </div>

        <!-- DIAGRAMA 3: CORTE TÉCNICO DE AMORTECEDORES HIDRÁULICOS & ESCOAMENTO AERODINÂMICO -->
        <div onclick="navegarPara('tuning'); mudarAbaTuning('amortecedores')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navegarPara('tuning');mudarAbaTuning('amortecedores');}" role="button" tabindex="0" aria-label="Abrir bancada de amortecedores e aerodinâmica" class="cursor-pointer glass-panel p-4 rounded-xl hover:border-neutral-500 transition-all">
            <div class="flex items-center justify-between mb-2.5 border-b border-neutral-800 pb-2">
                <div>
                    <span class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <i data-lucide="wind" class="w-3.5 h-3.5 text-neutral-400"></i> 3. Hidráulica de Amortecimento (Coilover) &amp; Aerodinâmica
                    </span>
                    <span class="text-[10px] font-mono text-neutral-400">Corte Interno de Êmbolo/Válvulas (Retorno/Compressão) + Vetores de Downforce</span>
                </div>
                <span class="text-[10px] font-mono bg-neutral-900 text-neutral-200 px-2 py-0.5 rounded border border-neutral-700">Calibrar →</span>
            </div>

            <svg id="svg-blueprint-amortecimento" role="img" aria-labelledby="svg-amortecimento-title svg-amortecimento-desc" viewBox="0 0 520 210" class="w-full h-52 bg-[#0c0c0c] rounded-lg border border-neutral-800">
                <title id="svg-amortecimento-title">Diagrama Técnico de Aerodinâmica e Amortecimento Hidráulico</title>
                <desc id="svg-amortecimento-desc">Linhas de fluxo de ar do túnel de vento, vetores de sustentação negativa downforce e corte do êmbolo hidráulico de retorno e compressão.</desc>
                <rect width="520" height="210" fill="url(#cad-grid-1)" />
                <line x1="255" y1="8" x2="255" y2="202" stroke="#2e2e2e" stroke-dasharray="4,3" stroke-width="1" />

                <!-- ================= ESQUERDA: CORTE TÉCNICO DE AMORTECEDORES DIANTEIRO E TRASEIRO ================= -->
                <text x="128" y="16" fill="#d4d4d4" font-size="9" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">CORTE COILOVER — HIDRÁULICA (D &amp; T)</text>

                <!-- Amortecedor Dianteiro em Corte (x: 72) -->
                <g transform="translate(72, 28)">
                    <text x="0" y="6" fill="#a3a3a3" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">DIANTEIRO</text>
                    <!-- Top Mount (Coxim Superior CNC) -->
                    <path d="M -22,12 L 22,12 L 16,20 L -16,20 Z" fill="#404040" stroke="#d4d4d4" stroke-width="1" />
                    <circle cx="0" cy="16" r="3" fill="#e5e5e5" />
                    <!-- Haste Cromada do Êmbolo -->
                    <rect x="-3.5" y="20" width="7" height="58" fill="#d4d4d4" stroke="#262626" stroke-width="0.8" />
                    <!-- Cilindro Hidráulico Monotubo em Corte -->
                    <rect x="-15" y="62" width="30" height="74" rx="2" fill="#171717" stroke="#a3a3a3" stroke-width="1.4" />
                    <!-- Câmara de Óleo e Câmara de Nitrogênio Pressurizado -->
                    <line x1="-14" y1="118" x2="14" y2="118" stroke="#737373" stroke-width="2.5" />
                    <text x="0" y="130" fill="#737373" font-size="6.5" font-family="JetBrains Mono, monospace" text-anchor="middle">N2 GAS</text>
                    <!-- Êmbolo Principal com Válvulas Laminadas (Posição dinâmica conforme compressão/retorno) -->
                    <g transform="translate(0, ${76 + (cursoCompD - cursoRetD) * 0.35})">
                        <rect x="-14" y="-5" width="28" height="10" fill="#a3a3a3" stroke="#ffffff" stroke-width="1" />
                        <line x1="-8" y1="-5" x2="-8" y2="5" stroke="#0a0a0a" stroke-width="1.5" />
                        <line x1="8" y1="-5" x2="8" y2="5" stroke="#0a0a0a" stroke-width="1.5" />
                        <!-- Vetor Retorno (Descida/Extensão) -->
                        <line x1="-8" y1="7" x2="-8" y2="${7 + cursoRetD}" stroke="#f5f5f5" stroke-width="1.8" />
                        <polygon points="-8,${10 + cursoRetD} -11,${6 + cursoRetD} -5,${6 + cursoRetD}" fill="#f5f5f5" />
                        <!-- Vetor Compressão (Subida) -->
                        <line x1="8" y1="-7" x2="8" y2="${-7 - cursoCompD}" stroke="${corStatusAmort}" stroke-width="1.8" />
                        <polygon points="8,${-10 - cursoCompD} 5,${-6 - cursoCompD} 11,${-6 - cursoCompD}" fill="${corStatusAmort}" />
                    </g>
                    <!-- Espiras da Mola Helicoidal Externa -->
                    <path d="M -22,26 L 22,34 L -22,42 L 22,50 L -22,58 L 22,66 L -22,74 L 22,82 L -22,90 L 22,98" fill="none" stroke="#737373" stroke-width="2.2" stroke-opacity="0.65" />
                    <!-- Olhal Inferior de Fixação -->
                    <circle cx="0" cy="143" r="5" fill="#141414" stroke="#d4d4d4" stroke-width="1.5" />
                    <text x="0" y="157" fill="#e5e5e5" font-size="7.5" font-family="JetBrains Mono, monospace" text-anchor="middle">R:${s.retornoDianteiro.toFixed(1)} C:${s.compDianteira.toFixed(1)}</text>
                </g>

                <!-- Amortecedor Traseiro em Corte (x: 184) -->
                <g transform="translate(184, 28)">
                    <text x="0" y="6" fill="#a3a3a3" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">TRASEIRO</text>
                    <path d="M -22,12 L 22,12 L 16,20 L -16,20 Z" fill="#404040" stroke="#d4d4d4" stroke-width="1" />
                    <circle cx="0" cy="16" r="3" fill="#e5e5e5" />
                    <rect x="-3.5" y="20" width="7" height="58" fill="#d4d4d4" stroke="#262626" stroke-width="0.8" />
                    <rect x="-15" y="62" width="30" height="74" rx="2" fill="#171717" stroke="#a3a3a3" stroke-width="1.4" />
                    <line x1="-14" y1="118" x2="14" y2="118" stroke="#737373" stroke-width="2.5" />
                    <text x="0" y="130" fill="#737373" font-size="6.5" font-family="JetBrains Mono, monospace" text-anchor="middle">N2 GAS</text>
                    <g transform="translate(0, ${76 + (cursoCompT - cursoRetT) * 0.35})">
                        <rect x="-14" y="-5" width="28" height="10" fill="#a3a3a3" stroke="#ffffff" stroke-width="1" />
                        <line x1="-8" y1="-5" x2="-8" y2="5" stroke="#0a0a0a" stroke-width="1.5" />
                        <line x1="8" y1="-5" x2="8" y2="5" stroke="#0a0a0a" stroke-width="1.5" />
                        <line x1="-8" y1="7" x2="-8" y2="${7 + cursoRetT}" stroke="#f5f5f5" stroke-width="1.8" />
                        <polygon points="-8,${10 + cursoRetT} -11,${6 + cursoRetT} -5,${6 + cursoRetT}" fill="#f5f5f5" />
                        <line x1="8" y1="-7" x2="8" y2="${-7 - cursoCompT}" stroke="${corStatusAmort}" stroke-width="1.8" />
                        <polygon points="8,${-10 - cursoCompT} 5,${-6 - cursoCompT} 11,${-6 - cursoCompT}" fill="${corStatusAmort}" />
                    </g>
                    <path d="M -22,26 L 22,34 L -22,42 L 22,50 L -22,58 L 22,66 L -22,74 L 22,82 L -22,90 L 22,98" fill="none" stroke="#737373" stroke-width="2.2" stroke-opacity="0.65" />
                    <circle cx="0" cy="143" r="5" fill="#141414" stroke="#d4d4d4" stroke-width="1.5" />
                    <text x="0" y="157" fill="#e5e5e5" font-size="7.5" font-family="JetBrains Mono, monospace" text-anchor="middle">R:${s.retornoTraseiro.toFixed(1)} C:${s.compTraseira.toFixed(1)}</text>
                </g>

                <text x="128" y="198" fill="#a3a3a3" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Razão Comp/Ret: ${(c ? c.ratioDiant : ratioD).toFixed(2)} D | ${(c ? c.ratioTras : 0.55).toFixed(2)} T</text>

                <!-- ================= DIREITA: TÚNEL DE VENTO, EFEITO SOLO VENTURI & DOWNFORCE ================= -->
                <text x="388" y="16" fill="#d4d4d4" font-size="9" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">AERODINÂMICA — SPLITTER, VENTURI &amp; ASA</text>

                <!-- Linhas de Corrente de Fluxo Aerodinâmico (Streamlines) -->
                <path d="M 268,96 Q 310,92 340,72 Q 385,48 435,58 Q 475,64 508,52" fill="none" stroke="#525252" stroke-width="1.2" stroke-dasharray="5,3" />
                <path d="M 268,114 Q 305,112 335,88 Q 385,62 440,72 Q 480,76 508,64" fill="none" stroke="#737373" stroke-width="1.2" stroke-dasharray="5,3" />
                <!-- Fluxo Acelerado Sob o Assoalho (Efeito Venturi) -->
                <path d="M 268,150 L 315,152 L 435,152 L 498,136" fill="none" stroke="#a3a3a3" stroke-width="1.5" stroke-dasharray="3,2" />

                <!-- Perfil em Corte de Splitter Dianteiro, Assoalho Plano, Carroceria e Difusor Traseiro -->
                <path d="M 284,146 L 302,146 L 306,122 Q 335,102 365,82 L 418,82 L 456,104 L 484,108 L 484,134 L 448,144 L 284,148 Z"
                      fill="#1a1a1a" stroke="#d4d4d4" stroke-width="1.5" />
                <!-- Lâmina do Splitter Dianteiro & Canard -->
                <path d="M 274,147 L 312,147 L 312,150 L 274,150 Z" fill="#ffffff" />
                <path d="M 292,135 L 310,130 L 310,133 L 292,138 Z" fill="#a3a3a3" />

                <!-- Perfil de Asa Traseira com Ângulo de Ataque Dinâmico -->
                <line x1="466" y1="84" x2="462" y2="108" stroke="#a3a3a3" stroke-width="2" />
                <g transform="translate(466, 82) rotate(${(pctAeroR - 50) * 0.18})">
                    <path d="M -18,-3 Q 0,4 20,-5 Q 8,6 -18,2 Z" fill="#f5f5f5" stroke="#ffffff" stroke-width="1" />
                </g>

                <!-- Vetor Vertical de Downforce Dianteiro -->
                <line x1="302" y1="${96 - pctAeroF * 0.28}" x2="302" y2="140" stroke="#ffffff" stroke-width="2.5" />
                <polygon points="302,144 297,135 307,135" fill="#ffffff" />
                <text x="302" y="${90 - pctAeroF * 0.28}" fill="#ffffff" font-size="8.5" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">${s.aeroDianteira.toFixed(0)} kgf</text>

                <!-- Vetor Vertical de Downforce Traseiro -->
                <line x1="466" y1="${66 - pctAeroR * 0.28}" x2="466" y2="104" stroke="#ffffff" stroke-width="2.5" />
                <polygon points="466,108 461,99 471,99" fill="#ffffff" />
                <text x="466" y="${60 - pctAeroR * 0.28}" fill="#ffffff" font-size="8.5" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">${s.aeroTraseira.toFixed(0)} kgf</text>

                <!-- Rodas Simplificadas de Referência no Túnel -->
                <circle cx="326" cy="144" r="14" fill="#111" stroke="#737373" stroke-width="1.5" />
                <circle cx="442" cy="144" r="14" fill="#111" stroke="#737373" stroke-width="1.5" />
                <line x1="266" y1="159" x2="508" y2="159" stroke="#525252" stroke-width="1.2" />

                <text x="388" y="178" fill="#e5e5e5" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Downforce Total a ${s.velocidadeMaxima} km/h: ${c ? c.downfTotal.toFixed(0) : (s.aeroDianteira + s.aeroTraseira)} kgf</text>
                <text x="388" y="196" fill="#a3a3a3" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Balanço Aero: ${c ? (c.aeroBalance * 100).toFixed(0) : 46}% Diant / ${c ? (100 - c.aeroBalance * 100).toFixed(0) : 54}% Tras</text>
            </svg>
        </div>

        <!-- DIAGRAMA 4: PLANTA TÉCNICA DO POWERTRAIN, DIFERENCIAIS & SISTEMA HIDRÁULICO DE FREIOS -->
        <div onclick="navegarPara('tuning'); mudarAbaTuning('diferencial')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navegarPara('tuning');mudarAbaTuning('diferencial');}" role="button" tabindex="0" aria-label="Abrir bancada de diferenciais e freios" class="cursor-pointer glass-panel p-4 rounded-xl hover:border-neutral-500 transition-all">
            <div class="flex items-center justify-between mb-2.5 border-b border-neutral-800 pb-2">
                <div>
                    <span class="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <i data-lucide="cog" class="w-3.5 h-3.5 text-neutral-400"></i> 4. Planta Técnica do Drivetrain (${s.transmissao}) &amp; Circuito de Freios
                    </span>
                    <span class="text-[10px] font-mono text-neutral-400">Motor (${s.posicaoMotor}), Cardan, Diferenciais Ativos, Discos Ventilados e Repartição de Frenagem</span>
                </div>
                <span class="text-[10px] font-mono bg-neutral-900 text-neutral-200 px-2 py-0.5 rounded border border-neutral-700">Calibrar →</span>
            </div>

            <svg id="svg-blueprint-drivetrain" role="img" aria-labelledby="svg-drivetrain-title svg-drivetrain-desc" viewBox="0 0 520 210" class="w-full h-52 bg-[#0c0c0c] rounded-lg border border-neutral-800">
                <title id="svg-drivetrain-title">Diagrama Técnico de Transmissão, Diferenciais e Circuito de Freios</title>
                <desc id="svg-drivetrain-desc">Raio-X superior do chassi indicando motor, árvore de transmissão, diferenciais dianteiro, central e traseiro e linhas hidráulicas de freio.</desc>
                <rect width="520" height="210" fill="url(#cad-grid-1)" />

                <text x="260" y="16" fill="#d4d4d4" font-size="9" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">RAIO-X SUPERIOR — POWERTRAIN (${splitFront}% D / ${splitRear}% T) &amp; FREIOS (${s.freioBalanco}% D | ${s.freioPressao}% PRESSÃO)</text>

                <!-- Contorno Estrutural do Monobloco e Longarinas em Vista Superior -->
                <path d="M 52,72 Q 44,108 52,144 L 94,162 L 426,162 L 468,144 Q 476,108 468,72 L 426,54 L 94,54 Z"
                      fill="#121212" stroke="#383838" stroke-width="1.5" />
                <!-- Longarinas Internas do Chassi -->
                <line x1="82" y1="84" x2="438" y2="84" stroke="#262626" stroke-width="2" />
                <line x1="82" y1="132" x2="438" y2="132" stroke="#262626" stroke-width="2" />

                <!-- Eixo Cardan Longitudinal e Semi-Eixos (Ativos conforme AWD/RWD/FWD) -->
                <line x1="136" y1="108" x2="384" y2="108" stroke="${s.transmissao === 'FWD' ? '#2e2e2e' : '#a3a3a3'}" stroke-width="5" />
                <!-- Juntas Homocinéticas / Acoplamentos Flexíveis do Cardan -->
                <rect x="202" y="102" width="6" height="12" fill="#525252" stroke="#d4d4d4" stroke-width="0.8" />
                <rect x="312" y="102" width="6" height="12" fill="#525252" stroke="#d4d4d4" stroke-width="0.8" />

                <!-- Semi-Eixos Dianteiros Esquerdo e Direito -->
                <line x1="136" y1="50" x2="136" y2="166" stroke="${s.transmissao === 'RWD' ? '#383838' : '#e5e5e5'}" stroke-width="3.5" />
                <!-- Semi-Eixos Traseiros Esquerdo e Direito -->
                <line x1="384" y1="50" x2="384" y2="166" stroke="${s.transmissao === 'FWD' ? '#383838' : '#e5e5e5'}" stroke-width="3.5" />

                <!-- Linhas Hidráulicas de Freio e Válvula Proporcionadora -->
                <rect x="218" y="72" width="22" height="10" rx="1" fill="#262626" stroke="${corStatusFreio}" stroke-width="1.2" />
                <path d="M 218,77 L 152,77 L 152,48 M 152,77 L 152,168" fill="none" stroke="${corStatusFreio}" stroke-width="1" stroke-dasharray="3,2" />
                <path d="M 240,77 L 368,77 L 368,48 M 368,77 L 368,168" fill="none" stroke="#737373" stroke-width="1" stroke-dasharray="3,2" />

                <!-- Bloco do Motor Detalhado (Posicionado dinamicamente em Dianteiro, Central ou Traseiro) -->
                <g transform="translate(${motorPosX}, 108)">
                    <rect x="-24" y="-18" width="48" height="36" rx="3" fill="#262626" stroke="#f5f5f5" stroke-width="1.5" />
                    <!-- Cilindros / Bobinas e Coletor de Admissão -->
                    <circle cx="-14" cy="-6" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1" />
                    <circle cx="-5" cy="-6" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1" />
                    <circle cx="4" cy="-6" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1" />
                    <circle cx="13" cy="-6" r="3.5" fill="#141414" stroke="#a3a3a3" stroke-width="1" />
                    <rect x="-18" y="4" width="36" height="8" rx="1" fill="#171717" stroke="#737373" stroke-width="1" />
                </g>

                <!-- Diferencial Dianteiro (Coroa e Caixa Satélite) -->
                <g transform="translate(136, 108)">
                    <rect x="-14" y="-14" width="28" height="28" rx="4" fill="#171717" stroke="${s.transmissao === 'RWD' ? '#525252' : '#ffffff'}" stroke-width="1.5" />
                    <circle cx="0" cy="0" r="7" fill="none" stroke="#a3a3a3" stroke-dasharray="2,2" stroke-width="1.5" />
                </g>

                <!-- Diferencial Central / Caixa de Transferência AWD -->
                <g transform="translate(260, 108)">
                    <rect x="-22" y="-14" width="44" height="28" rx="4" fill="#1c1c1c" stroke="${s.transmissao === 'AWD' ? '#ffffff' : '#525252'}" stroke-width="1.5" />
                    <text x="0" y="3" fill="#ffffff" font-size="7.5" font-family="JetBrains Mono, monospace" font-weight="bold" text-anchor="middle">${splitFront}/${splitRear}%</text>
                </g>

                <!-- Diferencial Esportivo Traseiro -->
                <g transform="translate(384, 108)">
                    <rect x="-15" y="-15" width="30" height="30" rx="4" fill="#171717" stroke="${s.transmissao === 'FWD' ? '#525252' : '#ffffff'}" stroke-width="1.5" />
                    <circle cx="0" cy="0" r="8" fill="none" stroke="#d4d4d4" stroke-dasharray="2,2" stroke-width="1.5" />
                </g>

                <!-- 4 Conjuntos de Rodas, Pneus de Alta Largura, Discos Ventilados e Pinças em Planta -->
                <!-- Roda Diant Esq -->
                <g transform="translate(136, 40)">
                    <rect x="-24" y="-12" width="48" height="20" rx="3" fill="#1c1c1c" stroke="#d4d4d4" stroke-width="1.4" />
                    <rect x="-14" y="9" width="28" height="4" fill="#a3a3a3" />
                    <rect x="4" y="7" width="10" height="7" rx="1" fill="${corStatusFreio}" />
                </g>
                <!-- Roda Diant Dir -->
                <g transform="translate(136, 176)">
                    <rect x="-24" y="-8" width="48" height="20" rx="3" fill="#1c1c1c" stroke="#d4d4d4" stroke-width="1.4" />
                    <rect x="-14" y="-13" width="28" height="4" fill="#a3a3a3" />
                    <rect x="4" y="-14" width="10" height="7" rx="1" fill="${corStatusFreio}" />
                </g>
                <!-- Roda Tras Esq -->
                <g transform="translate(384, 40)">
                    <rect x="-26" y="-12" width="52" height="22" rx="3" fill="#1c1c1c" stroke="#d4d4d4" stroke-width="1.4" />
                    <rect x="-14" y="11" width="28" height="4" fill="#a3a3a3" />
                    <rect x="-14" y="9" width="10" height="7" rx="1" fill="#d4d4d4" />
                </g>
                <!-- Roda Tras Dir -->
                <g transform="translate(384, 176)">
                    <rect x="-26" y="-10" width="52" height="22" rx="3" fill="#1c1c1c" stroke="#d4d4d4" stroke-width="1.4" />
                    <rect x="-14" y="-15" width="28" height="4" fill="#a3a3a3" />
                    <rect x="-14" y="-16" width="10" height="7" rx="1" fill="#d4d4d4" />
                </g>

                <!-- Rótulos Técnicos -->
                <text x="64" y="111" fill="#a3a3a3" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">FRENTE</text>
                <text x="136" y="142" fill="#e5e5e5" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Diff D: ${s.diffDiantAcel}/${s.diffDiantDesac}%</text>
                <text x="384" y="142" fill="#e5e5e5" font-size="8" font-family="JetBrains Mono, monospace" text-anchor="middle">Diff T: ${s.diffTrasAcel}/${s.diffTrasDesac}%</text>
                <text x="260" y="198" fill="#d4d4d4" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="middle">Freios: ${s.freioBalanco}% Diant / ${(100 - s.freioBalanco).toFixed(0)}% Tras (Ideal ~${c ? c.biasIdeal.toFixed(0) : 54}%)</text>
            </svg>
        </div>
    `;

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// ==========================================
// 4. GRÁFICOS GERADOS DINAMICAMENTE (CHART.JS)
// ==========================================
function atualizarGraficosDinamicos(s, c, resDiag) {
    if (typeof Chart === 'undefined' || !c) return;

    const l = window.limitesAtuais || {};
    const fontMono = "'JetBrains Mono', monospace";

    // ---------------------------------------------------------
    // GRÁFICO 1: Curva Dinâmica de Força Trativa vs Limite de Aderência
    // ---------------------------------------------------------
    const canvasTracao = $('chartCurvaMotorTracao');
    if (canvasTracao) {
        const velMax = Math.max(120, s.velocidadeMaxima || 394);
        const passos = 10;
        const labelsVel = [];
        const serieForcaMotriz = [];
        const serieLimiteGrip = [];

        const potWatts = c.potenciaKw * 1000;
        const forcaPicoInicial = (c.torqueKgfm / Math.max(0.01, 0.033)) * 0.42;

        for (let i = 0; i <= passos; i++) {
            const vKmh = Math.round((velMax / passos) * i);
            labelsVel.push(`${vKmh} km/h`);

            const vMs = Math.max(6, vKmh / 3.6);
            // Força trativa nas rodas limitada pelo torque em baixa e pela potência P = F * v em média/alta
            const forcaPorPotencia = (potWatts * 0.88 / vMs) / 9.80665;
            const forcaTrativa = Math.round(Math.min(forcaPicoInicial, forcaPorPotencia));
            serieForcaMotriz.push(forcaTrativa);

            // Limite de aderência dinâmico que cresce com o downforce aerodinâmico na velocidade vKmh
            const propVelQuad = Math.pow(vKmh / velMax, 2);
            const dfVel = c.downfTotal * propVelQuad;
            const cargaMotrizVel = s.transmissao === 'FWD'
                ? (c.massDiant + c.downfDiant * propVelQuad)
                : (s.transmissao === 'RWD'
                    ? (c.massTras + c.downfTras * propVelQuad)
                    : (s.peso + dfVel) * 0.94);

            const fatorAwd = s.transmissao === 'AWD' ? 1.18 : 0.92;
            const gripMaxKgf = Math.round(cargaMotrizVel * c.mu * fatorAwd);
            serieLimiteGrip.push(gripMaxKgf);
        }

        const badgeTracao = $('badge-status-tracao-chart');
        if (badgeTracao) {
            if (c.ratioTracao > 1.45) {
                badgeTracao.className = 'status-badge status-danger';
                badgeTracao.innerText = 'Perda de Tração em Baixa';
            } else if (c.ratioTracao > 1.15) {
                badgeTracao.className = 'status-badge status-warning';
                badgeTracao.innerText = 'No Limite de Aderência';
            } else {
                badgeTracao.className = 'status-badge status-success';
                badgeTracao.innerText = 'Tração Estável';
            }
        }

        if (graficosInstancias.motorTracao) {
            graficosInstancias.motorTracao.data.labels = labelsVel;
            graficosInstancias.motorTracao.data.datasets[0].data = serieForcaMotriz;
            graficosInstancias.motorTracao.data.datasets[1].data = serieLimiteGrip;
            graficosInstancias.motorTracao.update('none');
        } else {
            graficosInstancias.motorTracao = new Chart(canvasTracao.getContext('2d'), {
                type: 'line',
                data: {
                    labels: labelsVel,
                    datasets: [
                        {
                            label: 'Força Trativa Demandada (kgf)',
                            data: serieForcaMotriz,
                            borderColor: '#ffffff',
                            backgroundColor: 'rgba(255, 255, 255, 0.08)',
                            borderWidth: 2,
                            pointRadius: 2.5,
                            pointBackgroundColor: '#ffffff',
                            fill: true,
                            tension: 0.25
                        },
                        {
                            label: 'Limite de Aderência dos Pneus + Aero (kgf)',
                            data: serieLimiteGrip,
                            borderColor: '#22c55e',
                            borderDash: [5, 4],
                            borderWidth: 2,
                            pointRadius: 2,
                            pointBackgroundColor: '#22c55e',
                            fill: false,
                            tension: 0.25
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: true,
                            labels: { color: '#a3a3a3', font: { family: fontMono, size: 10 }, boxWidth: 12 }
                        }
                    },
                    scales: {
                        x: {
                            grid: { color: '#1f1f1f' },
                            ticks: { color: '#a3a3a3', font: { family: fontMono, size: 9 } },
                            title: { display: true, text: 'Velocidade do Veículo (km/h)', color: '#737373', font: { family: fontMono, size: 9 } }
                        },
                        y: {
                            grid: { color: '#1f1f1f' },
                            ticks: { color: '#a3a3a3', font: { family: fontMono, size: 9 } },
                            title: { display: true, text: 'Força Longitudinal (kgf)', color: '#737373', font: { family: fontMono, size: 9 } }
                        }
                    }
                }
            });
        }
    }

    // ---------------------------------------------------------
    // GRÁFICO 2: Progressão Aerodinâmica (Downforce vs Velocidade)
    // ---------------------------------------------------------
    const canvasAero = $('chartAeroDownforce');
    if (canvasAero) {
        const velMax = Math.max(120, s.velocidadeMaxima || 394);
        const passos = 8;
        const labelsAero = [];
        const dfDiantSerie = [];
        const dfTrasSerie = [];
        const dfTotalSerie = [];

        for (let i = 0; i <= passos; i++) {
            const v = Math.round((velMax / passos) * i);
            labelsAero.push(`${v} km/h`);
            const fator = Math.pow(v / velMax, 2);
            const dF = Math.round(c.downfDiant * fator);
            const dT = Math.round(c.downfTras * fator);
            dfDiantSerie.push(dF);
            dfTrasSerie.push(dT);
            dfTotalSerie.push(dF + dT);
        }

        const badgeAero = $('badge-status-aero-chart');
        if (badgeAero) {
            badgeAero.innerText = `Pico: ${c.downfTotal.toFixed(0)} kgf (${(c.aeroBalance * 100).toFixed(0)}% D / ${(100 - c.aeroBalance * 100).toFixed(0)}% T)`;
        }

        if (graficosInstancias.aeroDownforce) {
            graficosInstancias.aeroDownforce.data.labels = labelsAero;
            graficosInstancias.aeroDownforce.data.datasets[0].data = dfTotalSerie;
            graficosInstancias.aeroDownforce.data.datasets[1].data = dfTrasSerie;
            graficosInstancias.aeroDownforce.data.datasets[2].data = dfDiantSerie;
            graficosInstancias.aeroDownforce.update('none');
        } else {
            graficosInstancias.aeroDownforce = new Chart(canvasAero.getContext('2d'), {
                type: 'line',
                data: {
                    labels: labelsAero,
                    datasets: [
                        {
                            label: 'Downforce Total (kgf)',
                            data: dfTotalSerie,
                            borderColor: '#ffffff',
                            backgroundColor: 'rgba(255, 255, 255, 0.06)',
                            borderWidth: 2,
                            pointRadius: 2,
                            fill: true,
                            tension: 0.3
                        },
                        {
                            label: 'Eixo Traseiro (kgf)',
                            data: dfTrasSerie,
                            borderColor: '#a3a3a3',
                            borderWidth: 1.5,
                            pointRadius: 1.5,
                            fill: false,
                            tension: 0.3
                        },
                        {
                            label: 'Eixo Dianteiro (kgf)',
                            data: dfDiantSerie,
                            borderColor: '#525252',
                            borderDash: [4, 3],
                            borderWidth: 1.5,
                            pointRadius: 1.5,
                            fill: false,
                            tension: 0.3
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: true,
                            labels: { color: '#a3a3a3', font: { family: fontMono, size: 10 }, boxWidth: 12 }
                        }
                    },
                    scales: {
                        x: {
                            grid: { color: '#1f1f1f' },
                            ticks: { color: '#a3a3a3', font: { family: fontMono, size: 9 } },
                            title: { display: true, text: 'Velocidade (km/h)', color: '#737373', font: { family: fontMono, size: 9 } }
                        },
                        y: {
                            grid: { color: '#1f1f1f' },
                            ticks: { color: '#a3a3a3', font: { family: fontMono, size: 9 } },
                            title: { display: true, text: 'Carga Vertical (kgf)', color: '#737373', font: { family: fontMono, size: 9 } }
                        }
                    }
                }
            });
        }
    }

    // ---------------------------------------------------------
    // GRÁFICO 3: Curva Dinâmica de Eficiência de Rolagem (#chartRolagem)
    // ---------------------------------------------------------
    const canvasRolagem = $('chartRolagem');
    if (canvasRolagem) {
        const alvoRoll = (s.transmissao === 'AWD' && c.fracDiant > 0.52) ? (c.fracDiant - 0.06) : c.fracDiant;
        const deltaAtual = c.propRollDiant - alvoRoll;
        const modOver = s.posicaoMotor === 'Traseiro' ? 1.35 : 1.0;
        const modUnder = s.transmissao === 'FWD' ? 1.20 : 1.0;

        const labelsDelta = [];
        const dataCurva = [];
        const dataPontoAtual = [];

        let idxMaisProximo = 0;
        let menorDif = 999;

        const deltas = [];
        for (let d = -0.24; d <= 0.2401; d += 0.02) {
            deltas.push(d);
        }

        deltas.forEach((d, idx) => {
            if (Math.abs(d - deltaAtual) < menorDif) {
                menorDif = Math.abs(d - deltaAtual);
                idxMaisProximo = idx;
            }
        });

        deltas.forEach((d, idx) => {
            labelsDelta.push(`${(d * 100).toFixed(0)}%`);
            let pen = 0;
            if (d > 0) pen = Math.min(1, (d / 0.25) * modUnder);
            else if (d < 0) pen = Math.min(1, (Math.abs(d) / 0.22) * modOver);
            const score = Math.round(100 - pen * 100);
            dataCurva.push(score);
            dataPontoAtual.push(idx === idxMaisProximo ? score : null);
        });

        const corPonto = Math.abs(deltaAtual) <= 0.06 ? '#22c55e' : (Math.abs(deltaAtual) <= 0.14 ? '#eab308' : '#ef4444');
        setText('badge-audit-roll-delta', `Delta Atual: ${(deltaAtual * 100 >= 0 ? '+' : '')}${(deltaAtual * 100).toFixed(1)}%`);

        if (graficosInstancias.rolagem) {
            graficosInstancias.rolagem.data.labels = labelsDelta;
            graficosInstancias.rolagem.data.datasets[0].data = dataCurva;
            graficosInstancias.rolagem.data.datasets[1].data = dataPontoAtual;
            graficosInstancias.rolagem.data.datasets[1].pointBackgroundColor = corPonto;
            graficosInstancias.rolagem.data.datasets[1].borderColor = corPonto;
            graficosInstancias.rolagem.update('none');
        } else {
            graficosInstancias.rolagem = new Chart(canvasRolagem.getContext('2d'), {
                type: 'line',
                data: {
                    labels: labelsDelta,
                    datasets: [
                        {
                            label: 'Eficiência Dinâmica de Rolagem (%)',
                            data: dataCurva,
                            borderColor: '#a3a3a3',
                            backgroundColor: 'rgba(163, 163, 163, 0.06)',
                            borderWidth: 2,
                            pointRadius: 0,
                            fill: true,
                            tension: 0.25
                        },
                        {
                            label: 'Ponto Operacional Atual do Veículo',
                            data: dataPontoAtual,
                            borderColor: corPonto,
                            pointBackgroundColor: corPonto,
                            pointRadius: 6,
                            pointHoverRadius: 8,
                            showLine: false
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: true,
                            labels: { color: '#a3a3a3', font: { family: fontMono, size: 10 }, boxWidth: 12 }
                        }
                    },
                    scales: {
                        x: {
                            grid: { color: '#1f1f1f' },
                            ticks: { color: '#a3a3a3', font: { family: fontMono, size: 9 } },
                            title: { display: true, text: 'Delta (Rigidez Diant. - Alvo de Massa)', color: '#737373', font: { family: fontMono, size: 9 } }
                        },
                        y: {
                            grid: { color: '#1f1f1f' },
                            min: 0,
                            max: 100,
                            ticks: { color: '#a3a3a3', font: { family: fontMono, size: 9 } },
                            title: { display: true, text: 'Score de Equilíbrio (%)', color: '#737373', font: { family: fontMono, size: 9 } }
                        }
                    }
                }
            });
        }
    }

    // ---------------------------------------------------------
    // GRÁFICO 4: Envelope de Utilização dos Limites Configurados (%)
    // ---------------------------------------------------------
    const canvasEnvelope = $('chartEnvelopeLimites');
    if (canvasEnvelope) {
        const pct = (val, min, max) => {
            if (max === undefined || min === undefined || max <= min) return 50;
            return Math.round(Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100)));
        };

        const itensEnvelope = [
            { nome: 'Pneu Diant.', val: pct(s.pneuDianteiro, l.pneuMin ?? 1.0, l.pneuMax ?? 3.5) },
            { nome: 'Mola Diant.', val: pct(s.molaDianteira, l.molaDiantMin ?? 59.1, l.molaDiantMax ?? 295.5) },
            { nome: 'Mola Tras.', val: pct(s.molaTraseira, l.molaTrasMin ?? 59.1, l.molaTrasMax ?? 295.5) },
            { nome: 'ARB Diant.', val: pct(s.arbDianteira, l.arbMin ?? 1.0, l.arbMax ?? 65.0) },
            { nome: 'ARB Tras.', val: pct(s.arbTraseira, l.arbMin ?? 1.0, l.arbMax ?? 65.0) },
            { nome: 'Alt. Diant.', val: pct(s.alturaDianteira, l.alturaDiantMin ?? 12.1, l.alturaDiantMax ?? 14.8) },
            { nome: 'Alt. Tras.', val: pct(s.alturaTraseira, l.alturaTrasMin ?? 10.8, l.alturaTrasMax ?? 13.5) },
            { nome: 'Aero Diant.', val: pct(s.aeroDianteira, l.aeroDiantMin ?? 94, l.aeroDiantMax ?? 179) },
            { nome: 'Aero Tras.', val: pct(s.aeroTraseira, l.aeroTrasMin ?? 112, l.aeroTrasMax ?? 219) },
            { nome: 'Press. Freio', val: pct(s.freioPressao, l.freioPressaoMin ?? 50, l.freioPressaoMax ?? 200) }
        ];

        const labelsEnv = itensEnvelope.map(i => i.nome);
        const valoresEnv = itensEnvelope.map(i => i.val);
        const coresEnv = valoresEnv.map(v => (v < 5 || v > 95) ? '#ef4444' : ((v < 15 || v > 88) ? '#eab308' : '#e5e5e5'));

        if (graficosInstancias.envelopeLimites) {
            graficosInstancias.envelopeLimites.data.labels = labelsEnv;
            graficosInstancias.envelopeLimites.data.datasets[0].data = valoresEnv;
            graficosInstancias.envelopeLimites.data.datasets[0].backgroundColor = coresEnv;
            graficosInstancias.envelopeLimites.update('none');
        } else {
            graficosInstancias.envelopeLimites = new Chart(canvasEnvelope.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: labelsEnv,
                    datasets: [{
                        label: '% da Faixa [Mín - Máx]',
                        data: valoresEnv,
                        backgroundColor: coresEnv,
                        borderRadius: 2,
                        barThickness: 12
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: {
                            min: 0,
                            max: 100,
                            grid: { color: '#1f1f1f' },
                            ticks: { color: '#a3a3a3', font: { family: fontMono, size: 9 }, callback: (v) => v + '%' }
                        },
                        y: {
                            grid: { display: false },
                            ticks: { color: '#d4d4d4', font: { family: fontMono, size: 9 } }
                        }
                    }
                }
            });
        }
    }
}

// ==========================================
// 5. RENDERIZAÇÃO DA AUDITORIA & TELEMETRIA
// ==========================================
function renderizarAuditoria(setup, c, resultado) {
    if (!resultado) return;

    const containerBarras = $('auditoria-modulos-barras');
    if (containerBarras && resultado.modulos) {
        containerBarras.innerHTML = resultado.modulos.map(m => {
            const cor = m.score >= 85 ? 'bg-emerald-500' : (m.score >= 60 ? 'bg-amber-500' : 'bg-red-500');
            const corTxt = m.score >= 85 ? 'text-emerald-400' : (m.score >= 60 ? 'text-amber-400' : 'text-red-400');
            return `
                <div class="bg-[#121212] border border-neutral-800 rounded-lg p-3">
                    <div class="flex justify-between items-center mb-1.5">
                        <span class="text-xs font-semibold text-neutral-300">${m.nome}</span>
                        <span class="text-xs font-mono font-bold ${corTxt}">${m.score}%</span>
                    </div>
                    <div class="w-full bg-neutral-800 rounded-sm h-1.5">
                        <div class="${cor} h-1.5 rounded-sm transition-all duration-300" style="width: ${m.score}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    if (c) {
        const deltaBias = setup.freioBalanco - c.biasIdeal;
        let riscoTrava = 'Baixo (Estável)';
        let corTrava = 'text-emerald-400';
        let corBarraTrava = 'bg-emerald-500';
        if (deltaBias > 6 || deltaBias < -6) { riscoTrava = 'Moderado (Atenção)'; corTrava = 'text-amber-400'; corBarraTrava = 'bg-amber-500'; }
        if (deltaBias > 12 || deltaBias < -10) { riscoTrava = 'Crítico (Trava Rodas)'; corTrava = 'text-red-400'; corBarraTrava = 'bg-red-500'; }

        const elTrava = $('audit-trava-rodas');
        if (elTrava) {
            elTrava.innerText = riscoTrava;
            elTrava.className = `text-xs font-mono font-bold ${corTrava}`;
        }
        const barTrava = $('audit-trava-bar');
        if (barTrava) {
            barTrava.className = `${corBarraTrava} h-2 rounded-sm w-full transition-all`;
        }

        const riscoMergulho = Math.min(100, Math.max(10, (1 - (c.pctMolaDiant || 0.5)) * 75 + (setup.freioBalanco - 50) * 0.8));
        const riscoAgachamento = Math.min(100, Math.max(10, (1 - (c.pctMolaTras || 0.5)) * 75 + (setup.diffCentro - 50) * 0.4));

        setText('audit-mergulho-pct', `${riscoMergulho.toFixed(0)}%`);
        const barraMergulho = $('audit-mergulho-bar');
        if (barraMergulho) {
            barraMergulho.style.width = `${riscoMergulho}%`;
            barraMergulho.className = `${riscoMergulho > 70 ? 'bg-red-500' : (riscoMergulho > 45 ? 'bg-amber-500' : 'bg-emerald-500')} h-2 rounded-sm transition-all`;
        }

        setText('audit-agachamento-pct', `${riscoAgachamento.toFixed(0)}%`);
        const barraAgachamento = $('audit-agachamento-bar');
        if (barraAgachamento) {
            barraAgachamento.style.width = `${riscoAgachamento}%`;
            barraAgachamento.className = `${riscoAgachamento > 70 ? 'bg-red-500' : (riscoAgachamento > 45 ? 'bg-amber-500' : 'bg-emerald-500')} h-2 rounded-sm transition-all`;
        }
    }

    const containerDiag = $('auditoria-diagnosticos-lista');
    if (containerDiag && resultado.alertas) {
        const ESTILOS = {
            danger: { bg: 'bg-red-950/30', borda: 'border-red-500/50', badge: 'bg-red-500 text-black', label: 'CRÍTICO' },
            warning: { bg: 'bg-amber-950/30', borda: 'border-amber-500/50', badge: 'bg-amber-500 text-black', label: 'ATENÇÃO' },
            info: { bg: 'bg-blue-950/30', borda: 'border-blue-500/50', badge: 'bg-blue-500 text-black', label: 'INFORMAÇÃO' },
            success: { bg: 'bg-emerald-950/30', borda: 'border-emerald-500/50', badge: 'bg-emerald-500 text-black', label: 'CALIBRADO' },
        };

        containerDiag.innerHTML = resultado.alertas.map(a => {
            const e = ESTILOS[a.tipo] || ESTILOS.info;
            const sugestaoHTML = a.sugestao
                ? `<div class="mt-2.5 p-2 bg-[#111111] rounded border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                    <i data-lucide="arrow-right-circle" class="w-4 h-4 text-emerald-400 flex-shrink-0"></i>
                    <span><b>Ação Recomendada:</b> ${a.sugestao}</span>
                   </div>`
                : '';

            return `
                <div class="${e.bg} border ${e.borda} rounded-lg p-4 transition-all">
                    <div class="flex items-center gap-2.5 mb-2">
                        <span class="${e.badge} text-[10px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">${e.label}</span>
                        <span class="text-xs font-mono text-neutral-400">${a.modulo}</span>
                        <h4 class="text-sm font-bold text-white">${a.titulo}</h4>
                    </div>
                    <p class="text-xs text-neutral-300 leading-relaxed">${a.msg}</p>
                    ${sugestaoHTML}
                </div>
            `;
        }).join('');

        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
}

// ==========================================
// 6. RENDERIZAÇÃO DA GARAGEM (DIRETÓRIO DE CARROS & SETUPS)
// ==========================================
function renderizarGaragemCards() {
    const grid = $('garagem-cards-grid');
    if (!grid) return;

    if (!carrosGaragem || carrosGaragem.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full text-center py-12 text-neutral-400">
                <i data-lucide="car" class="w-12 h-12 mx-auto mb-3 opacity-40"></i>
                <p>Nenhum veículo cadastrado no momento.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = carrosGaragem.map(c => {
        const ehAtivo = carroAtivo && String(carroAtivo.id) === String(c.id);
        const badgeLogo = typeof BrandLogos !== 'undefined'
            ? BrandLogos.renderBadge(c.nome, 'md')
            : `<div class="w-9 h-9 bg-neutral-800 rounded"></div>`;

        const equivPot = c.unidadePotencia === 'kW'
            ? `~${(c.potencia * 1.35962).toFixed(0)} cv`
            : `${c.potencia} cv`;

        return `
            <div class="glass-panel rounded-xl p-5 flex flex-col justify-between gap-4 transition-all ${ehAtivo ? 'border-white bg-[#1a1a1a]' : 'hover:border-neutral-600'}">
                <div>
                    <div class="flex items-start justify-between gap-3 mb-3">
                        <div class="flex items-center gap-3">
                            ${badgeLogo}
                            <div>
                                <h3 class="text-base font-bold text-white">${c.nome}</h3>
                                <p class="text-[11px] text-neutral-400 font-mono">${c.descricao || 'Especificação Técnica Automotiva'}</p>
                            </div>
                        </div>
                        ${ehAtivo ? '<span class="px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 text-[10px] font-bold uppercase tracking-wider flex-shrink-0">EM BANCADA</span>' : ''}
                    </div>

                    <div class="grid grid-cols-2 gap-2 text-xs font-mono bg-[#111111] p-3 rounded-lg border border-neutral-800 mb-3">
                        <div>
                            <span class="text-neutral-500 block text-[10px] uppercase">Potência</span>
                            <span class="font-bold text-white">${c.potencia} ${c.unidadePotencia} (${equivPot})</span>
                        </div>
                        <div>
                            <span class="text-neutral-500 block text-[10px] uppercase">Torque</span>
                            <span class="font-bold text-neutral-200">${c.torque} ${c.unidadeTorque}</span>
                        </div>
                        <div>
                            <span class="text-neutral-500 block text-[10px] uppercase">Tração &amp; Motor</span>
                            <span class="font-bold text-neutral-200">${c.transmissao} (${c.posicaoMotor})</span>
                        </div>
                        <div>
                            <span class="text-neutral-500 block text-[10px] uppercase">Massa &amp; Vel. Máx</span>
                            <span class="font-bold text-neutral-200">${c.peso} kg • ${c.velocidadeMaxima} km/h</span>
                        </div>
                    </div>
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-neutral-800">
                    <button onclick="selecionarCarroDaGaragem(${c.id}); navegarPara('cockpit')"
                        class="px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${ehAtivo ? 'bg-white hover:bg-neutral-200 text-black' : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700'}">
                        <i data-lucide="${ehAtivo ? 'gauge' : 'check'}" class="w-3.5 h-3.5"></i>
                        ${ehAtivo ? 'Abrir no Cockpit' : 'Selecionar Veículo'}
                    </button>
                    <div class="flex gap-1.5">
                        <button onclick="selecionarCarroDaGaragem(${c.id}, false); navegarPara('tuning')" title="Configurar Ficha Base e Limites"
                            class="px-2.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition-colors">
                            <i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i> Limites
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// ==========================================
// 7. CONFIGURAÇÃO & EXECUÇÃO DO AGENTE GEMINI
// ==========================================
async function carregarConfiguracoesAgenteNaAba() {
    try {
        const res = await fetch('/api/limits');
        const settings = await res.json();

        if ($('agentTempInput')) $('agentTempInput').value = settings.agentTemperature ?? 0.4;
        setText('txt-agent-temp', (settings.agentTemperature ?? 0.4).toFixed(2));

        if ($('agentStyleSelect')) $('agentStyleSelect').value = settings.agentStyle || 'tecnico';
        if ($('agentPrioritySelect')) $('agentPrioritySelect').value = settings.agentPriority || 'equilibrio';
        if ($('agentCustomPromptArea')) $('agentCustomPromptArea').value = settings.agentCustomPrompt || '';
        if ($('agentModelSelect')) $('agentModelSelect').value = settings.geminiModel || 'gemini-helium';

        const statusKey = $('status-key-agente-aba');
        if (statusKey) {
            statusKey.innerText = settings.geminiConfigured
                ? `Chave Configurada (${settings.geminiKeySource === 'env' ? '.env' : 'SQLite'})`
                : 'Chave externa não informada (Motor Físico Local ativo)';
            statusKey.className = settings.geminiConfigured
                ? 'text-xs font-mono text-emerald-400 block mt-1'
                : 'text-xs font-mono text-amber-400 block mt-1';
        }
    } catch (e) {
        console.error('Erro ao carregar configurações do agente:', e);
    }
}

async function salvarConfiguracoesDoAgente() {
    const btn = $('btn-salvar-config-agente');
    if (btn) btn.disabled = true;

    try {
        const payload = {
            ...(window.limitesAtuais || {}),
            agentTemperature: parseFloat($('agentTempInput')?.value) || 0.4,
            agentStyle: $('agentStyleSelect')?.value || 'tecnico',
            agentPriority: $('agentPrioritySelect')?.value || 'equilibrio',
            agentCustomPrompt: $('agentCustomPromptArea')?.value || '',
            geminiModel: $('agentModelSelect')?.value || 'gemini-helium'
        };

        const keyNova = $('apiKeyAgenteAba')?.value?.trim();
        if (keyNova && keyNova.length > 5) {
            payload.geminiApiKey = keyNova;
        }

        const res = await fetch('/api/limits', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast(data.mensagem || 'Parâmetros do Agente salvos com sucesso.');
        }
        await carregarConfiguracoesAgenteNaAba();
    } catch (e) {
        console.error('Erro ao salvar configurações do agente:', e);
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Erro ao salvar parâmetros do Agente', 'error');
        }
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function executarCalculo(modo = 'combinado', btnId = 'btn-calculo-combinado') {
    const validacao = validarLimitesDoPainel();
    if (!validacao.valido) {
        navegarPara('tuning');
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Corrija os limites mínimos/máximos inválidos antes de calcular.', 'error');
        }
        return;
    }

    const btn = $(btnId) || $('btn-executar-gemini-global');
    const textoOriginal = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Calculando...`;
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    try {
        const fichaCarro = coletarSetup();
        window.setupAntesIa = { ...fichaCarro };
        const instrucaoUsuario = $('instrucaoExtraGemini')?.value || $('agentCustomPromptArea')?.value || '';

        const resposta = await fetch('/api/gemini/tunning', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                fichaCarro,
                limites: validacao.limites || window.limitesAtuais || {},
                instrucaoUsuario,
                modo
            })
        });

        if (!resposta.ok) {
            const texto = await resposta.text();
            throw new Error(texto || 'Falha ao calcular setup.');
        }

        const resultado = await resposta.json();

        if (resultado.setup) {
            window.ultimoSetupIa = { ...resultado.setup };
            Object.keys(resultado.setup).forEach(chave => {
                if (camposDesativados.has(chave)) return;
                syncVar(chave, resultado.setup[chave]);
                const el = $(chave);
                if (el) el.value = resultado.setup[chave];
            });
        }

        atualizarInterface();
        exibirRelatorioGeminiNaTela(resultado);

        const rotuloModo = modo === 'automatico' ? 'Cálculo automático' : modo === 'agente' ? 'Cálculo do agente' : 'Agente + automático';
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast(`${rotuloModo} aplicado (${resultado.nomeSugerido}).`);
        }
    } catch (erro) {
        console.error('Erro ao executar cálculo de tunagem:', erro);
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast(erro.message || 'Erro ao calcular tunagem', 'error');
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = textoOriginal;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
    }
}

function executarAgenteGemini() {
    return executarCalculo('combinado', 'btn-calculo-combinado');
}

function exibirRelatorioGeminiNaTela(dadosIa) {
    ultimoRelatorioIa = dadosIa;
    const card = $('card-relatorio-gemini-cockpit');
    if (!card || !dadosIa) return;

    card.classList.remove('hidden');
    setText('gemini-subtitulo-modelo', `${dadosIa.modelo || 'Engenharia de Telemetria'} • ${dadosIa.nomeSugerido || ''}`);
    setText('gemini-resumo-geral', dadosIa.resumoGeral || '');
    renderizarRevisaoDoAgente(dadosIa);

    const mod = dadosIa.explicacaoPorModulo || {};
    const grid = $('gemini-modulos-grid');
    if (grid) {
        const itens = [
            { titulo: 'Pneus & Alinhamento', texto: mod.pneusAlinhamento, aba: 'alinhamento' },
            { titulo: 'Molas, ARB & Altura', texto: mod.suspensaoArb, aba: 'suspensao' },
            { titulo: 'Amortecimento Hidráulico', texto: mod.amortecedores, aba: 'amortecedores' },
            { titulo: 'Aerodinâmica Aplicada', texto: mod.aerodinamica, aba: 'aero' },
            { titulo: 'Freios & Diferencial', texto: mod.freiosDiferencial, aba: 'diferencial' }
        ];
        grid.innerHTML = itens.filter(i => i.texto).map(i => `
            <div onclick="navegarPara('tuning'); mudarAbaTuning('${i.aba}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navegarPara('tuning');mudarAbaTuning('${i.aba}');}" role="button" tabindex="0" aria-label="Inspecionar recomendação: ${escapeHtml(i.titulo)}" class="cursor-pointer bg-[#111111] hover:bg-neutral-900 border border-neutral-800 hover:border-neutral-600 rounded-lg p-3 transition-all">
                <div class="flex items-center justify-between mb-1">
                    <span class="font-bold text-white uppercase text-[10px]">${escapeHtml(i.titulo)}</span>
                    <span class="text-[9px] font-mono text-neutral-400">Inspecionar →</span>
                </div>
                <p class="text-neutral-300 leading-relaxed text-[11px]">${escapeHtml(i.texto)}</p>
            </div>
        `).join('');
    }
}

function renderizarRevisaoDoAgente(dadosIa) {
    const bloco = $('gemini-revisao-bloco');
    if (!bloco) return;

    const rev = dadosIa && dadosIa.revisao;
    if (!rev || !Array.isArray(rev.alteracoes)) {
        bloco.classList.add('hidden');
        bloco.innerHTML = '';
        return;
    }

    bloco.classList.remove('hidden');

    const alteradas = rev.alteracoes.filter(a => a.alterado);
    const cabecalho = `Pente fino do agente: ${rev.totalAlterados} de ${rev.totalCampos} campos ajustados em relação ao cálculo do motor físico.`;

    const linhas = alteradas.map(a => {
        const sinal = a.delta > 0 ? '+' : '';
        const corte = a.limitado ? ' <span class="text-amber-400">(cortado pelo limite)</span>' : '';
        const just = a.justificativa ? `<span class="text-neutral-400"> — ${escapeHtml(a.justificativa)}</span>` : '';
        return `<li class="flex flex-wrap gap-x-2">
            <span class="font-semibold text-white">${escapeHtml(a.rotulo)}</span>
            <span class="font-mono text-neutral-400">${a.valorBase} → <span class="text-emerald-400">${a.valorRevisado}</span> ${escapeHtml(a.unidade)} (${sinal}${a.delta})</span>${corte}${just}
        </li>`;
    }).join('');

    const parecer = rev.parecerFinal
        ? `<p class="text-[11px] text-neutral-300 leading-relaxed">${escapeHtml(rev.parecerFinal)}</p>`
        : '';

    bloco.innerHTML = `
        <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider text-neutral-300">Revisão do Agente (pente fino)</span>
            <span class="text-[10px] font-mono text-neutral-400">${rev.totalAlterados}/${rev.totalCampos} alterados</span>
        </div>
        <p class="text-[11px] text-neutral-300">${escapeHtml(cabecalho)}</p>
        ${parecer}
        ${alteradas.length ? `<ul class="space-y-1 text-[11px] mt-1">${linhas}</ul>` : '<p class="text-[11px] text-neutral-400">Nenhum valor precisou de correção: o setup do motor físico foi mantido integralmente.</p>'}
    `;
}

// ==========================================
// 8. ATUALIZAÇÃO GERAL DA INTERFACE
// ==========================================
function atualizarInterface() {
    aplicarSelectsTunagem();
    const setup = coletarSetup();
    atualizarTextos(setup);

    let computados = null;
    if (typeof computarValores === 'function') {
        computados = computarValores(setup);
    }

    let resultadoDiag = null;
    if (typeof gerarDiagnosticos === 'function') {
        resultadoDiag = gerarDiagnosticos(setup);
        window.ultimoScoreCalculado = resultadoDiag.scoreFinal;
    }

    renderizarCockpit(setup, computados, resultadoDiag);
    renderizarAuditoria(setup, computados, resultadoDiag);
    atualizarGraficosDinamicos(setup, computados, resultadoDiag);
}

// ==========================================
// 9. SALVAMENTO DE FICHA BASE E LIMITES & GESTÃO DE CARROS
// ==========================================
function abrirModalCarro(modo = 'novo', carId = null) {
    if (modo === 'editar') {
        if (carId) selecionarCarroDaGaragem(carId, false);
        navegarPara('tuning');
        const painel = $('painel-config-ficha-limites');
        if (painel) painel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
    }

    const modal = $('modal-carro-sqlite');
    if (!modal) return;
    if ($('novoCarro_nome')) $('novoCarro_nome').value = '';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function fecharModalCarro() {
    const modal = $('modal-carro-sqlite');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

async function criarNovoCarroRapido() {
    const nome = $('novoCarro_nome')?.value?.trim();
    if (!nome) {
        return alert('Informe o nome/modelo do veículo.');
    }

    const validacao = validarLimitesDoPainel();
    const limitesBase = (validacao.valido && validacao.limites) ? validacao.limites : (window.limitesAtuais || {});

    const payload = {
        nome,
        potencia: numOuPadrao($('novoCarro_potencia')?.value, 550),
        unidadePotencia: 'kW',
        torque: numOuPadrao($('novoCarro_torque')?.value, 650),
        unidadeTorque: 'Nm',
        peso: numOuPadrao($('novoCarro_peso')?.value, 1420),
        pesoDianteira: numOuPadrao($('novoCarro_pesoDianteira')?.value, 52),
        transmissao: $('novoCarro_transmissao')?.value || 'AWD',
        posicaoMotor: 'Dianteiro',
        velocidadeMaxima: numOuPadrao($('novoCarro_velocidadeMaxima')?.value, 330),
        cilindrada: 4.0,
        acel0a97: 2.4,
        acel0a161: 5.1,
        gLateral: 1.30,
        tipoPneu: 'Semi-Slick',
        estiloPilotagem: 'Circuito e Rua',
        usoUrbano: true,
        limites: limitesBase
    };

    try {
        const res = await fetch('/api/cars', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.erro || 'Erro ao cadastrar veículo.');

        fecharModalCarro();
        await carregarGaragemSqlite(data.carro.id);
        navegarPara('tuning');
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast(`Veículo "${nome}" criado. Configure seus limites na aba Tuning & Limites.`);
        }
    } catch (e) {
        console.error(e);
        alert(e.message || 'Erro ao criar veículo no SQLite.');
    }
}

async function salvarCarroNoSqlite() {
    const validacao = validarLimitesDoPainel();
    if (!validacao.valido) {
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Corrija os campos em vermelho (Mínimo > Máximo) antes de salvar.', 'error');
        }
        return;
    }

    const id = $('formCarro_id')?.value || (carroAtivo ? carroAtivo.id : '');
    const nome = ($('formCarro_nome')?.value?.trim()) || (carroAtivo ? carroAtivo.nome : 'Veículo Customizado');
    if (!nome) {
        return alert('Informe a identificação/modelo do veículo na Ficha Técnica Base.');
    }

    const s = coletarSetup();
    const limites = validacao.limites;

    const payload = {
        nome,
        cilindrada: s.cilindrada,
        potencia: s.potencia,
        unidadePotencia: s.unidadePotencia,
        torque: s.torque,
        unidadeTorque: s.unidadeTorque,
        peso: s.peso,
        pesoDianteira: s.pesoDianteira,
        transmissao: s.transmissao,
        posicaoMotor: s.posicaoMotor,
        velocidadeMaxima: s.velocidadeMaxima,
        acel0a97: s.acel0a97,
        acel0a161: s.acel0a161,
        gLateral: s.gLateral,
        tipoPneu: s.tipoPneu,
        estiloPilotagem: s.estiloPilotagem,
        usoUrbano: s.usoUrbano,
        limites
    };

    try {
        const url = id ? `/api/cars/${id}` : '/api/cars';
        const method = id ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.erro || 'Erro ao salvar configurações do veículo.');

        aplicarLimitesNosInputs(limites);
        salvarEstadoLocal();
        await carregarGaragemSqlite(data.carro.id);
        atualizarInterface();

        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Ficha técnica base e limites aplicados e salvos no SQLite.');
        }
    } catch (e) {
        console.error(e);
        alert(e.message || 'Erro ao salvar configurações no banco.');
    }
}

async function excluirCarroAtual() {
    const id = $('formCarro_id')?.value || (carroAtivo ? carroAtivo.id : null);
    if (!id) return;
    if (!confirm('Deseja realmente remover este veículo da Garagem SQLite?')) return;

    try {
        const res = await fetch(`/api/cars/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.erro || 'Não foi possível excluir.');

        fecharModalCarro();
        await carregarGaragemSqlite();
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Veículo removido da garagem.');
        }
    } catch (e) {
        alert(e.message);
    }
}

// ==========================================
// 10. GERENCIAMENTO DE SETUPS SALVOS (EXCLUSIVO NA GARAGEM)
// ==========================================
async function salvarSetupNoServidor() {
    const validacao = validarLimitesDoPainel();
    if (!validacao.valido) {
        navegarPara('tuning');
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Os limites possuem inconsistências (Mín > Máx). Corrija antes de salvar o setup.', 'error');
        }
        return;
    }

    const setup = coletarSetup();
    const sugestaoNome = (ultimoRelatorioIa && ultimoRelatorioIa.nomeSugerido)
        ? ultimoRelatorioIa.nomeSugerido
        : `${setup.nomeCarro} - ${setup.estiloPilotagem}`;

    const nomeDigitado = prompt('Informe o nome de identificação para registrar este Setup na Garagem:', sugestaoNome);
    if (!nomeDigitado) return;

    setup.nomeSetup = nomeDigitado.trim();
    setup.scoreFinal = window.ultimoScoreCalculado || 95;
    setup.geradoPorIa = Boolean(ultimoRelatorioIa);
    setup.explicacaoIa = ultimoRelatorioIa ? (ultimoRelatorioIa.resumoGeral || '') : '';

    try {
        const resposta = await fetch('/api/setups', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(setup)
        });
        if (resposta.ok) {
            await carregarListaSetups(carroAtivo ? carroAtivo.id : null);
            if (typeof AppCore !== 'undefined') {
                AppCore.showToast(`Setup "${setup.nomeSetup}" registrado na Garagem.`);
            }
        } else {
            alert('Erro ao registrar o setup.');
        }
    } catch (erro) {
        console.error('Falha na conexão com o servidor:', erro);
    }
}

async function carregarListaSetups(carId = null) {
    try {
        const url = carId ? `/api/setups?carId=${carId}` : '/api/setups';
        const resposta = await fetch(url);
        const lista = await resposta.json();
        const select = $('listaSetups');
        if (!select) return;

        select.innerHTML = '<option value="">Selecione um setup salvo...</option>';
        lista.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            const tagIa = s.geradoPorIa ? '[IA] ' : '';
            const tagScore = s.scoreFinal ? ` (${s.scoreFinal} pts)` : '';
            opt.textContent = `${tagIa}${s.nomeSetup}${tagScore}`;
            select.appendChild(opt);
        });
    } catch (e) { console.error('Erro ao listar setups:', e); }
}

function filtrarSetups() {
    const termo = ($('buscaSetup')?.value || '').toLowerCase();
    const options = $('listaSetups')?.options || [];
    for (let i = 0; i < options.length; i++) {
        const text = options[i].text.toLowerCase();
        options[i].style.display = text.includes(termo) ? '' : 'none';
    }
}

async function aplicarSetupSelecionado() {
    const id = $('listaSetups')?.value;
    if (!id) return alert('Selecione um setup na lista primeiro.');

    try {
        const resposta = await fetch(`/api/setups/${id}`);
        const result = await resposta.json();

        Object.keys(result.dados).forEach(key => {
            const el = $(key);
            if (el) {
                el.value = result.dados[key];
                const elNum = $(key + '_num');
                if (elNum) elNum.value = result.dados[key];
            }
        });

        if (result.dados.usoUrbano !== undefined && $('usoUrbano')) {
            $('usoUrbano').value = result.dados.usoUrbano ? '1' : '0';
        }

        if (result.dados.camposDesativados !== undefined) {
            definirCamposDesativados(result.dados.camposDesativados);
        }

        if (result.explicacaoIa) {
            exibirRelatorioGeminiNaTela({
                modelo: 'Setup Carregado da Garagem',
                nomeSugerido: result.nomeSetup,
                resumoGeral: result.explicacaoIa
            });
        }

        salvarEstadoLocal();
        atualizarInterface();
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast(`Setup "${result.nomeSetup}" carregado e aplicado.`);
        }
    } catch (e) { console.error('Erro ao carregar setup:', e); }
}

function exportarSetupSelecionado() {
    const id = $('listaSetups')?.value;
    if (!id) return alert('Selecione um setup na lista para exportar o JSON.');
    window.open(`/api/setups/${id}/exportar`, '_blank', 'noopener,noreferrer');
}

async function deletarSetupSelecionado() {
    const id = $('listaSetups')?.value;
    if (!id) return alert('Selecione um setup na lista para excluir.');
    if (!confirm('Deseja excluir este setup do banco SQLite?')) return;

    try {
        const res = await fetch(`/api/setups/${id}`, { method: 'DELETE' });
        if (res.ok) {
            await carregarListaSetups(carroAtivo ? carroAtivo.id : null);
            if (typeof AppCore !== 'undefined') {
                AppCore.showToast('Setup excluído com sucesso.');
            }
        }
    } catch (e) {
        console.error(e);
    }
}

// ==========================================
// 11. INICIALIZAÇÃO DA APLICAÇÃO
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
    iniciarBancadaTuning();
    await carregarGaragemSqlite();

    // Verifica se há página/visão solicitada via pathname ou query string (ex: ?visao=tuning ou /garage.html)
    try {
        const params = new URLSearchParams(window.location.search);
        const mapaPath = {
            '/audit_dashboard.html': 'auditoria',
            '/garage.html': 'garagem',
            '/agent_config.html': 'agente',
            '/tuning.html': 'tuning'
        };
        const visaoParam = params.get('visao') || mapaPath[window.location.pathname];
        if (visaoParam && ['cockpit', 'tuning', 'auditoria', 'garagem', 'agente'].includes(visaoParam)) {
            navegarPara(visaoParam);
        } else {
            atualizarInterface();
        }
    } catch (e) {
        atualizarInterface();
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
});

// ==========================================
// 12. BANCADA 2.0 — ABAS, PIPELINE E FUSÃO COM TUNING & LIMITES
// ==========================================
function mudarAbaBancada(aba, btn) {
    const paineis = {
        veiculo: $('bancada-painel-veiculo'),
        componentes: $('bancada-painel-componentes')
    };
    Object.keys(paineis).forEach(chave => {
        const el = paineis[chave];
        if (el) el.classList.toggle('hidden', chave !== aba);
    });

    document.querySelectorAll('.bancada-tab-btn').forEach(botao => {
        const ativo = botao === btn || botao.id === 'bancada-tab-' + aba;
        botao.setAttribute('aria-selected', ativo ? 'true' : 'false');
        botao.classList.toggle('bg-white', ativo);
        botao.classList.toggle('text-black', ativo);
        botao.classList.toggle('border-white', ativo);
        botao.classList.toggle('font-bold', ativo);
        botao.classList.toggle('bg-neutral-900', !ativo);
        botao.classList.toggle('text-neutral-400', !ativo);
        botao.classList.toggle('border-neutral-800', !ativo);
        botao.classList.toggle('font-semibold', !ativo);
    });

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function iniciarBancadaTuning() {
    // A ficha técnica base nasce dentro do painel de limites; na bancada ela vive na aba 1.
    const slot = $('bancada-slot-ficha');
    const ficha = $('secao-ficha-tecnica-base');
    if (slot && ficha && ficha.parentElement !== slot) {
        slot.appendChild(ficha);
    }
    atualizarPipelineBancada('input');
}

function atualizarPipelineBancada(etapa) {
    const ordem = ['input', 'engine', 'agent', 'ready'];
    const indice = ordem.indexOf(etapa);
    document.querySelectorAll('#bancada-pipeline li').forEach(item => {
        const posicao = ordem.indexOf(item.dataset.step);
        item.classList.remove('border-emerald-500/50', 'text-emerald-400', 'border-white', 'text-white', 'bg-neutral-800');
        if (posicao < indice) {
            item.classList.add('border-emerald-500/50', 'text-emerald-400');
        } else if (posicao === indice) {
            item.classList.add('border-white', 'text-white', 'bg-neutral-800');
        }
    });
}