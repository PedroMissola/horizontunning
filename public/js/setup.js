(function () {
    'use strict';

    const GRUPOS = [
        { id: 'pressao', rotulo: 'Pressão dos pneus' },
        { id: 'cambio', rotulo: 'Câmbio' },
        { id: 'alinhamento', rotulo: 'Alinhamento' },
        { id: 'barras', rotulo: 'Barras estabilizadoras' },
        { id: 'molas', rotulo: 'Molas' },
        { id: 'altura', rotulo: 'Altura' },
        { id: 'amortecedores', rotulo: 'Amortecedores' },
        { id: 'aero', rotulo: 'Aerodinâmica' },
        { id: 'freios', rotulo: 'Freios' },
        { id: 'diferencial', rotulo: 'Diferencial' }
    ];

    const CAMPOS = [
        { chave: 'pneuDianteiro', rotulo: 'Pressão dianteira', grupo: 'pressao', unidade: 'bar', dec: 2, step: 0.05, minKey: 'pneuDiantMin', maxKey: 'pneuDiantMax' },
        { chave: 'pneuTraseiro', rotulo: 'Pressão traseira', grupo: 'pressao', unidade: 'bar', dec: 2, step: 0.05, minKey: 'pneuTrasMin', maxKey: 'pneuTrasMax' },
        { chave: 'marchas', rotulo: 'Limite de marchas', grupo: 'cambio', unidade: 'marchas', dec: 0, step: 1, minFixo: 1, maxFixo: 10, computavel: false },
        { chave: 'rpmLimite', rotulo: 'Limite de giro', grupo: 'cambio', unidade: 'rpm', dec: 0, step: 100, minFixo: 1000, maxFixo: 12000, computavel: false },
        { chave: 'camberDianteiro', rotulo: 'Camber dianteiro', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'camberDiantMin', maxKey: 'camberDiantMax' },
        { chave: 'camberTraseiro', rotulo: 'Camber traseiro', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'camberTrasMin', maxKey: 'camberTrasMax' },
        { chave: 'toeDianteiro', rotulo: 'Toe dianteiro', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'toeDiantMin', maxKey: 'toeDiantMax' },
        { chave: 'toeTraseiro', rotulo: 'Toe traseiro', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'toeTrasMin', maxKey: 'toeTrasMax' },
        { chave: 'casterDianteiro', rotulo: 'Caster dianteiro', grupo: 'alinhamento', unidade: '°', dec: 1, step: 0.1, minKey: 'casterMin', maxKey: 'casterMax' },
        { chave: 'arbDianteira', rotulo: 'Barra dianteira', grupo: 'barras', unidade: '', dec: 2, step: 0.05, minKey: 'arbDiantMin', maxKey: 'arbDiantMax' },
        { chave: 'arbTraseira', rotulo: 'Barra traseira', grupo: 'barras', unidade: '', dec: 2, step: 0.05, minKey: 'arbTrasMin', maxKey: 'arbTrasMax' },
        { chave: 'molaDianteira', rotulo: 'Mola dianteira', grupo: 'molas', unidade: '', dec: 2, step: 0.05, minKey: 'molaDiantMin', maxKey: 'molaDiantMax' },
        { chave: 'molaTraseira', rotulo: 'Mola traseira', grupo: 'molas', unidade: '', dec: 2, step: 0.05, minKey: 'molaTrasMin', maxKey: 'molaTrasMax' },
        { chave: 'alturaDianteira', rotulo: 'Altura dianteira', grupo: 'altura', unidade: 'cm', dec: 1, step: 0.1, minKey: 'alturaDiantMin', maxKey: 'alturaDiantMax' },
        { chave: 'alturaTraseira', rotulo: 'Altura traseira', grupo: 'altura', unidade: 'cm', dec: 1, step: 0.1, minKey: 'alturaTrasMin', maxKey: 'alturaTrasMax' },
        { chave: 'retornoDianteiro', rotulo: 'Retorno dianteiro', grupo: 'amortecedores', unidade: '', dec: 2, step: 0.05, minKey: 'retornoDiantMin', maxKey: 'retornoDiantMax' },
        { chave: 'retornoTraseiro', rotulo: 'Retorno traseiro', grupo: 'amortecedores', unidade: '', dec: 2, step: 0.05, minKey: 'retornoTrasMin', maxKey: 'retornoTrasMax' },
        { chave: 'compDianteira', rotulo: 'Compressão dianteira', grupo: 'amortecedores', unidade: '', dec: 2, step: 0.05, minKey: 'compDiantMin', maxKey: 'compDiantMax' },
        { chave: 'compTraseira', rotulo: 'Compressão traseira', grupo: 'amortecedores', unidade: '', dec: 2, step: 0.05, minKey: 'compTrasMin', maxKey: 'compTrasMax' },
        { chave: 'aeroDianteira', rotulo: 'Aero dianteira', grupo: 'aero', unidade: 'kgf', dec: 1, step: 0.5, minKey: 'aeroDiantMin', maxKey: 'aeroDiantMax' },
        { chave: 'aeroTraseira', rotulo: 'Aero traseira', grupo: 'aero', unidade: 'kgf', dec: 1, step: 0.5, minKey: 'aeroTrasMin', maxKey: 'aeroTrasMax' },
        { chave: 'freioBalanco', rotulo: 'Balanço de freio', grupo: 'freios', unidade: '%', dec: 0, step: 1, minKey: 'freioBalancoMin', maxKey: 'freioBalancoMax' },
        { chave: 'freioPressao', rotulo: 'Pressão de freio', grupo: 'freios', unidade: '%', dec: 0, step: 1, minKey: 'freioPressaoMin', maxKey: 'freioPressaoMax' },
        { chave: 'diffDiantAcel', rotulo: 'Diff dianteiro (acel.)', grupo: 'diferencial', unidade: '%', dec: 0, step: 1, minKey: 'diffDiantAcelMin', maxKey: 'diffDiantAcelMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
        { chave: 'diffDiantDesac', rotulo: 'Diff dianteiro (desacel.)', grupo: 'diferencial', unidade: '%', dec: 0, step: 1, minKey: 'diffDiantDesacMin', maxKey: 'diffDiantDesacMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
        { chave: 'diffTrasAcel', rotulo: 'Diff traseiro (acel.)', grupo: 'diferencial', unidade: '%', dec: 0, step: 1, minKey: 'diffTrasAcelMin', maxKey: 'diffTrasAcelMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
        { chave: 'diffTrasDesac', rotulo: 'Diff traseiro (desacel.)', grupo: 'diferencial', unidade: '%', dec: 0, step: 1, minKey: 'diffTrasDesacMin', maxKey: 'diffTrasDesacMax', minFallback: 'diffMin', maxFallback: 'diffMax' },
        { chave: 'diffCentro', rotulo: 'Diff central', grupo: 'diferencial', unidade: '%', dec: 0, step: 1, minKey: 'diffCentroMin', maxKey: 'diffCentroMax', minFallback: 'diffMin', maxFallback: 'diffMax' }
    ];

    const CAMPOS_POR_CHAVE = {};
    CAMPOS.forEach(function (c) { CAMPOS_POR_CHAVE[c.chave] = c; });

    const ESTADO = {
        carros: [],
        carroId: null,
        vehicle: {},
        fields: {},
        limites: {},
        engineValues: null,
        finalValues: null,
        changelog: [],
        summary: '',
        warnings: [],
        skippedFields: [],
        origem: '',
        modelo: '',
        stage: 'input',
        busy: false
    };

    function $(sel) { return document.querySelector(sel); }

    function num(v, fallback) {
        const n = Number(v);
        return Number.isFinite(n) ? n : fallback;
    }

    function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

    function roundTo(v, dec) {
        const f = Math.pow(10, dec || 0);
        return Math.round(v * f) / f;
    }

    function snap(v, min, max, step, dec) {
        const base = clamp(v, min, max);
        if (!step || step <= 0) return roundTo(base, dec);
        const passos = Math.round((base - min) / step);
        return roundTo(clamp(min + passos * step, min, max), dec);
    }

    function fmt(v, dec) {
        if (v === null || v === undefined || v === '') return '—';
        const n = Number(v);
        if (!Number.isFinite(n)) return '—';
        return n.toFixed(dec || 0);
    }

    function toast(msg) {
        const el = $('#toast');
        el.textContent = msg;
        el.classList.add('is-visible');
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { el.classList.remove('is-visible'); }, 2600);
    }

    async function apiGet(url) {
        const r = await fetch(url);
        const j = await r.json().catch(function () { return null; });
        if (!r.ok) throw new Error((j && (j.erro || j.mensagem)) || ('HTTP ' + r.status));
        return j;
    }

    async function apiPost(url, body) {
        const r = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const j = await r.json().catch(function () { return null; });
        if (!r.ok) {
            const err = new Error((j && (j.erro || j.mensagem)) || ('HTTP ' + r.status));
            err.payload = j;
            throw err;
        }
        return j;
    }

    // ---------- catálogo / estado dos campos ----------

    function limitesDoCampo(def, lim) {
        const min = def.minFixo !== undefined ? def.minFixo : num(lim[def.minKey], num(lim[def.minFallback], 0));
        const max = def.maxFixo !== undefined ? def.maxFixo : num(lim[def.maxKey], num(lim[def.maxFallback], 1));
        return { min: min, max: max };
    }

    function camposPadrao(limites) {
        const out = {};
        CAMPOS.forEach(function (def) {
            const faixa = limitesDoCampo(def, limites || {});
            const computavel = def.computavel !== false;
            const meio = (faixa.min + faixa.max) / 2;
            out[def.chave] = {
                enabled: computavel,
                currentValue: snap(meio, faixa.min, faixa.max, def.step, def.dec),
                minValue: faixa.min,
                maxValue: faixa.max,
                lockedReason: computavel ? '' : 'Parâmetro de contexto (não calculado pelo motor).'
            };
        });
        return out;
    }

    function aplicarLimitesDoCarro(carro) {
        const lim = carro.limites || ESTADO.limites || {};
        CAMPOS.forEach(function (def) {
            const faixa = limitesDoCampo(def, lim);
            const f = ESTADO.fields[def.chave];
            if (!f) return;
            f.minValue = faixa.min;
            f.maxValue = faixa.max;
            if (def.computavel === false) {
                f.enabled = false;
                f.lockedReason = f.lockedReason || 'Parâmetro de contexto (não calculado pelo motor).';
            }
            f.currentValue = snap(f.currentValue, faixa.min, faixa.max, def.step, def.dec);
        });
    }

    // ---------- veículo ----------

    function lerVeiculoDoForm() {
        return {
            nomeCarro: $('#v-modelo').value.trim() || 'Veículo',
            classePI: $('#v-classe').value.trim(),
            transmissao: $('#v-transmissao').value,
            posicaoMotor: $('#v-posicao').value,
            potencia: num($('#v-potencia').value, NaN),
            torque: num($('#v-torque').value, NaN),
            peso: num($('#v-peso').value, NaN),
            pesoDianteira: num($('#v-pesoDianteira').value, NaN),
            velocidadeMaxima: num($('#v-velMax').value, NaN),
            estiloPilotagem: $('#v-cenario').value,
            tipoPneu: $('#v-pneu').value,
            marchas: num($('#v-marchas').value, 6),
            rpmLimite: num($('#v-rpm').value, 8000)
        };
    }

    function preencherVeiculoDoCarro(carro) {
        $('#v-modelo').value = carro.nome || '';
        $('#v-classe').value = carro.classePI || '';
        $('#v-transmissao').value = carro.transmissao || 'AWD';
        $('#v-posicao').value = carro.posicaoMotor || 'Dianteiro';
        $('#v-potencia').value = carro.potencia !== undefined ? carro.potencia : '';
        $('#v-torque').value = carro.torque !== undefined ? carro.torque : '';
        $('#v-peso').value = carro.peso !== undefined ? carro.peso : '';
        $('#v-pesoDianteira').value = carro.pesoDianteira !== undefined ? carro.pesoDianteira : 55;
        $('#v-velMax').value = carro.velocidadeMaxima !== undefined ? carro.velocidadeMaxima : '';
        $('#v-cenario').value = carro.estiloPilotagem || 'Circuito';
        $('#v-pneu').value = carro.tipoPneu || 'Semi-Slick';
        $('#v-marchas').value = carro.marchas || 6;
        $('#v-rpm').value = carro.rpmLimite || 8000;
    }

    function validarVeiculo() {
        const v = lerVeiculoDoForm();
        const erros = [];
        if (!v.nomeCarro || v.nomeCarro === 'Veículo') erros.push({ campo: 'v-modelo', mensagem: 'Informe o modelo do carro.' });
        if (!(v.potencia > 0)) erros.push({ campo: 'v-potencia', mensagem: 'Potência deve ser maior que zero (kW).' });
        if (!(v.torque > 0)) erros.push({ campo: 'v-torque', mensagem: 'Torque deve ser maior que zero (Nm).' });
        if (!(v.peso >= 300 && v.peso <= 4000)) erros.push({ campo: 'v-peso', mensagem: 'Peso deve estar entre 300 e 4000 kg.' });
        if (!(v.pesoDianteira >= 30 && v.pesoDianteira <= 70)) erros.push({ campo: 'v-pesoDianteira', mensagem: 'Distribuição dianteira deve estar entre 30% e 70%.' });
        if (!(v.velocidadeMaxima >= 50 && v.velocidadeMaxima <= 600)) erros.push({ campo: 'v-velMax', mensagem: 'Velocidade máxima deve estar entre 50 e 600 km/h.' });
        if (!(v.marchas >= 1 && v.marchas <= 10)) erros.push({ campo: 'v-marchas', mensagem: 'Limite de marchas deve estar entre 1 e 10.' });
        if (!(v.rpmLimite >= 1000 && v.rpmLimite <= 12000)) erros.push({ campo: 'v-rpm', mensagem: 'Limite de giro deve estar entre 1000 e 12000 rpm.' });
        return { ok: erros.length === 0, erros: erros, vehicle: v };
    }

    function renderValidacaoVeiculo(erros) {
        const host = $('#validacao-veiculo');
        host.innerHTML = '';
        document.querySelectorAll('#panel-veiculo .field input').forEach(function (i) { i.classList.remove('is-invalid'); });
        if (!erros.length) {
            const ok = document.createElement('div');
            ok.className = 'msg msg-ok';
            ok.textContent = 'Contexto do veículo consistente.';
            host.appendChild(ok);
            return;
        }
        erros.forEach(function (e) {
            const div = document.createElement('div');
            div.className = 'msg msg-err';
            div.textContent = e.mensagem;
            host.appendChild(div);
            const input = document.getElementById(e.campo);
            if (input) input.classList.add('is-invalid');
        });
    }

    // ---------- campos ----------

    function validarCampos() {
        const erros = [];
        CAMPOS.forEach(function (def) {
            const f = ESTADO.fields[def.chave];
            if (!f) return;
            if (f.minValue > f.maxValue) {
                erros.push({ field: def.chave, mensagem: def.rotulo + ': mínimo ' + f.minValue + ' maior que o máximo ' + f.maxValue + '.' });
                return;
            }
            if (f.enabled && def.computavel !== false) {
                if (f.currentValue < f.minValue - 1e-9 || f.currentValue > f.maxValue + 1e-9) {
                    erros.push({ field: def.chave, mensagem: def.rotulo + ': valor atual ' + f.currentValue + ' fora da faixa [' + f.minValue + ', ' + f.maxValue + '].' });
                }
            }
        });
        return erros;
    }

    function linhaCampo(def) {
        const f = ESTADO.fields[def.chave];
        const row = document.createElement('div');
        row.className = 'campo' + (f.enabled ? '' : ' is-locked');
        row.dataset.chave = def.chave;

        const toggle = document.createElement('label');
        toggle.className = 'campo-toggle';
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = Boolean(f.enabled);
        check.disabled = def.computavel === false;
        check.dataset.role = 'enabled';
        const nome = document.createElement('span');
        nome.className = 'campo-nome';
        nome.textContent = def.rotulo;
        toggle.appendChild(check);
        toggle.appendChild(nome);

        const valores = document.createElement('div');
        valores.className = 'campo-valores';

        function inputValor(role, valor, passo, desabilitado) {
            const lab = document.createElement('label');
            const txt = document.createElement('span');
            txt.textContent = role === 'current' ? 'Atual' : (role === 'min' ? 'Mín' : 'Máx');
            const inp = document.createElement('input');
            inp.type = 'number';
            inp.step = String(passo);
            inp.value = valor;
            inp.dataset.role = role;
            inp.disabled = Boolean(desabilitado);
            lab.appendChild(txt);
            lab.appendChild(inp);
            return lab;
        }

        valores.appendChild(inputValor('current', f.currentValue, def.step, !f.enabled));
        valores.appendChild(inputValor('min', f.minValue, def.step, false));
        valores.appendChild(inputValor('max', f.maxValue, def.step, false));

        const unidade = document.createElement('span');
        unidade.className = 'campo-unidade';
        unidade.textContent = def.unidade || '';
        valores.appendChild(unidade);

        const motivo = document.createElement('input');
        motivo.type = 'text';
        motivo.className = 'campo-motivo';
        motivo.placeholder = 'Motivo do bloqueio (opcional)';
        motivo.value = f.lockedReason || '';
        motivo.dataset.role = 'reason';
        motivo.disabled = Boolean(f.enabled);

        const erro = document.createElement('p');
        erro.className = 'campo-erro';
        erro.dataset.role = 'erro';

        row.appendChild(toggle);
        row.appendChild(valores);
        row.appendChild(motivo);
        row.appendChild(erro);
        return row;
    }

    function renderCampos() {
        const host = $('#grupos');
        host.innerHTML = '';
        GRUPOS.forEach(function (g) {
            const defs = CAMPOS.filter(function (c) { return c.grupo === g.id; });
            if (!defs.length) return;
            const sec = document.createElement('section');
            sec.className = 'grupo';
            const h = document.createElement('h3');
            h.className = 'grupo-titulo';
            h.textContent = g.rotulo;
            sec.appendChild(h);
            const grid = document.createElement('div');
            grid.className = 'campos-grid';
            defs.forEach(function (def) { grid.appendChild(linhaCampo(def)); });
            sec.appendChild(grid);
            host.appendChild(sec);
        });
        atualizarErrosCampos();
    }

    function atualizarErrosCampos() {
        const erros = validarCampos();
        const porCampo = {};
        erros.forEach(function (e) { porCampo[e.field] = e.mensagem; });
        document.querySelectorAll('#grupos .campo').forEach(function (row) {
            const chave = row.dataset.chave;
            const erroEl = row.querySelector('[data-role="erro"]');
            const msg = porCampo[chave] || '';
            erroEl.textContent = msg;
            row.classList.toggle('is-invalid', Boolean(msg));
        });
        atualizarBadges(erros);
        return erros;
    }

    function atualizarBadges(errosCampos) {
        const v = validarVeiculo();
        const dotV = $('#dot-veiculo');
        dotV.className = 'tab-dot ' + (v.ok ? 'is-ok' : 'is-err');

        const erros = errosCampos || validarCampos();
        const dotC = $('#dot-componentes');
        dotC.className = 'tab-dot ' + (erros.length ? 'is-err' : 'is-ok');

        const status = $('#status-bar');
        if (ESTADO.busy) status.textContent = 'Processando...';
        else if (!v.ok) status.textContent = 'Contexto do veículo com pendências.';
        else if (erros.length) status.textContent = erros.length + ' campo(s) fora da faixa.';
        else status.textContent = 'Inputs válidos.';
    }

    // ---------- pipeline ----------

    function renderPipeline() {
        const ordem = ['input', 'engine', 'agent', 'ready'];
        const atual = ordem.indexOf(ESTADO.stage);
        document.querySelectorAll('#pipeline .pipeline-steps li').forEach(function (li) {
            const idx = ordem.indexOf(li.dataset.step);
            li.classList.remove('is-done', 'is-active');
            if (idx < atual) li.classList.add('is-done');
            else if (idx === atual) li.classList.add('is-active');
        });
    }

    function badgeOrigem(source) {
        const span = document.createElement('span');
        if (source === 'engine') { span.className = 'badge badge-engine'; span.textContent = 'Motor'; }
        else if (source === 'agent') { span.className = 'badge badge-agent'; span.textContent = 'Agente'; }
        else { span.className = 'badge badge-locked'; span.textContent = 'Travado'; }
        return span;
    }

    function renderResultado() {
        const sec = $('#resultado');
        if (!ESTADO.finalValues) { sec.classList.add('is-hidden'); return; }
        sec.classList.remove('is-hidden');

        const badge = $('#origem-badge');
        badge.className = 'badge ' + (ESTADO.stage === 'agent' ? 'badge-agent' : 'badge-engine');
        badge.textContent = ESTADO.origem || (ESTADO.stage === 'agent' ? 'Motor + Agente' : 'Motor de cálculo');

        $('#resumo').textContent = ESTADO.summary || '';

        const avisos = $('#avisos');
        avisos.innerHTML = '';
        (ESTADO.warnings || []).forEach(function (w) {
            const div = document.createElement('div');
            div.className = 'msg msg-warn';
            div.textContent = w.mensagem || JSON.stringify(w);
            avisos.appendChild(div);
        });

        const body = $('#changelog-body');
        body.innerHTML = '';
        (ESTADO.changelog || []).forEach(function (item) {
            const def = CAMPOS_POR_CHAVE[item.field];
            const dec = def ? def.dec : 2;
            const tr = document.createElement('tr');
            if (item.source === 'locked') tr.className = 'is-locked';

            const tdCampo = document.createElement('td');
            tdCampo.textContent = (item.label || (def ? def.rotulo : item.field)) + (def && def.unidade ? ' (' + def.unidade + ')' : '');

            const tdAntes = document.createElement('td');
            tdAntes.className = 'num';
            tdAntes.textContent = fmt(item.before, dec);

            const tdDepois = document.createElement('td');
            tdDepois.className = 'num after';
            tdDepois.textContent = fmt(item.after, dec);

            const tdOrigem = document.createElement('td');
            tdOrigem.appendChild(badgeOrigem(item.source));

            const tdMotivo = document.createElement('td');
            tdMotivo.textContent = item.reason || '';

            tr.appendChild(tdCampo);
            tr.appendChild(tdAntes);
            tr.appendChild(tdDepois);
            tr.appendChild(tdOrigem);
            tr.appendChild(tdMotivo);
            body.appendChild(tr);
        });

        const travados = $('#travados');
        travados.innerHTML = '';
        const lista = ESTADO.skippedFields || [];
        if (lista.length) {
            const titulo = document.createElement('strong');
            titulo.textContent = 'Campos fora do cálculo (' + lista.length + '): ';
            travados.appendChild(titulo);
            const texto = document.createTextNode(lista.map(function (s) {
                const def = CAMPOS_POR_CHAVE[s.field];
                return (def ? def.rotulo : s.field) + ' (' + (s.motivo || 'travado') + ')';
            }).join(' · '));
            travados.appendChild(texto);
        }

        $('#btn-aplicar').disabled = false;
    }

    function payloadPipeline(mode) {
        const v = validarVeiculo();
        const errosCampos = validarCampos();
        if (!v.ok) { renderValidacaoVeiculo(v.erros); mostrarAba('veiculo'); return null; }
        if (errosCampos.length) { atualizarErrosCampos(); mostrarAba('componentes'); toast('Corrija os campos fora da faixa antes de executar.'); return null; }

        const fields = {};
        CAMPOS.forEach(function (def) {
            const f = ESTADO.fields[def.chave];
            fields[def.chave] = {
                enabled: Boolean(f.enabled),
                currentValue: f.currentValue,
                minValue: f.minValue,
                maxValue: f.maxValue,
                lockedReason: f.lockedReason || ''
            };
        });
        return { vehicle: v.vehicle, fields: fields, limites: ESTADO.limites, mode: mode };
    }

    async function rodarPipeline(mode) {
        const body = payloadPipeline(mode);
        if (!body) return;
        ESTADO.busy = true;
        atualizarBadges();
        try {
            const resp = await apiPost('/api/gemini/pipeline', body);
            ESTADO.engineValues = resp.engineValues || null;
            ESTADO.finalValues = resp.finalValues || null;
            ESTADO.changelog = resp.changelog || [];
            ESTADO.summary = resp.summary || '';
            ESTADO.warnings = resp.warnings || [];
            ESTADO.skippedFields = resp.skippedFields || [];
            ESTADO.origem = resp.origem || '';
            ESTADO.modelo = resp.modelo || '';
            ESTADO.stage = mode === 'engine' ? 'engine' : 'agent';
            renderPipeline();
            renderResultado();
            toast(mode === 'engine' ? 'Motor de cálculo executado.' : 'Pente fino do agente concluído.');
        } catch (err) {
            const p = err.payload;
            if (p && p.erros && p.erros.length) {
                const msgs = p.erros.map(function (e) { return e.mensagem || (e.field + ': ' + e.tipo); }).join(' | ');
                toast('Validação recusou: ' + msgs);
            } else {
                toast('Falha no pipeline: ' + err.message);
            }
        } finally {
            ESTADO.busy = false;
            atualizarBadges();
        }
    }

    function aplicarFinal() {
        if (!ESTADO.finalValues) { toast('Rode o motor de cálculo antes de aplicar.'); return; }
        CAMPOS.forEach(function (def) {
            const f = ESTADO.fields[def.chave];
            const valor = ESTADO.finalValues[def.chave];
            if (f && valor !== undefined && valor !== null && f.enabled && def.computavel !== false) {
                f.currentValue = valor;
            }
        });
        ESTADO.stage = 'ready';
        renderCampos();
        renderPipeline();
        toast('Setup final aplicado nos valores atuais.');
    }

    async function salvarRascunho() {
        const v = validarVeiculo();
        const fields = {};
        CAMPOS.forEach(function (def) {
            const f = ESTADO.fields[def.chave];
            fields[def.chave] = {
                enabled: Boolean(f.enabled),
                currentValue: f.currentValue,
                minValue: f.minValue,
                maxValue: f.maxValue,
                lockedReason: f.lockedReason || ''
            };
        });
        const nomeSetup = 'Rascunho ' + (v.vehicle.nomeCarro || 'veículo') + ' ' + new Date().toLocaleString('pt-BR');
        try {
            await apiPost('/api/setups', {
                nomeSetup: nomeSetup,
                carroId: ESTADO.carroId,
                vehicle: v.vehicle,
                fields: fields,
                finalValues: ESTADO.finalValues,
                changelog: ESTADO.changelog
            });
            toast('Rascunho salvo na garagem.');
        } catch (err) {
            toast('Não foi possível salvar o rascunho: ' + err.message);
        }
    }

    // ---------- navegação ----------

    function mostrarAba(nome) {
        document.querySelectorAll('.tab').forEach(function (t) {
            t.classList.toggle('is-active', t.dataset.tab === nome);
        });
        $('#panel-veiculo').classList.toggle('is-hidden', nome !== 'veiculo');
        $('#panel-componentes').classList.toggle('is-hidden', nome !== 'componentes');
    }

    function bindEventos() {
        document.querySelectorAll('.tab').forEach(function (t) {
            t.addEventListener('click', function () { mostrarAba(t.dataset.tab); });
        });

        $('#btn-validar').addEventListener('click', function () {
            const v = validarVeiculo();
            renderValidacaoVeiculo(v.erros);
            if (v.ok) {
                ESTADO.stage = 'input';
                renderPipeline();
                mostrarAba('componentes');
                toast('Contexto validado.');
            }
            atualizarBadges();
        });

        document.querySelectorAll('#panel-veiculo input, #panel-veiculo select').forEach(function (el) {
            el.addEventListener('input', function () { atualizarBadges(); });
            el.addEventListener('change', function () { atualizarBadges(); });
        });

        const grupos = $('#grupos');
        grupos.addEventListener('change', function (ev) {
            const row = ev.target.closest('.campo');
            if (!row) return;
            const def = CAMPOS_POR_CHAVE[row.dataset.chave];
            const f = ESTADO.fields[def.chave];
            if (!f) return;
            const role = ev.target.dataset.role;
            if (role === 'enabled') {
                f.enabled = ev.target.checked;
                if (!f.enabled && !f.lockedReason) f.lockedReason = 'Desativado pelo usuário.';
                if (f.enabled) f.lockedReason = '';
                renderCampos();
            }
        });

        grupos.addEventListener('input', function (ev) {
            const row = ev.target.closest('.campo');
            if (!row) return;
            const def = CAMPOS_POR_CHAVE[row.dataset.chave];
            const f = ESTADO.fields[def.chave];
            if (!f) return;
            const role = ev.target.dataset.role;
            if (role === 'current') f.currentValue = num(ev.target.value, f.currentValue);
            else if (role === 'min') f.minValue = num(ev.target.value, f.minValue);
            else if (role === 'max') f.maxValue = num(ev.target.value, f.maxValue);
            else if (role === 'reason') f.lockedReason = ev.target.value;
            atualizarErrosCampos();
        });

        $('#btn-salvar').addEventListener('click', salvarRascunho);
        $('#btn-motor').addEventListener('click', function () { rodarPipeline('engine'); });
        $('#btn-agente').addEventListener('click', function () { rodarPipeline('full'); });
        $('#btn-aplicar').addEventListener('click', aplicarFinal);

        $('#carro-select').addEventListener('change', function (ev) {
            const id = Number(ev.target.value);
            const carro = ESTADO.carros.find(function (c) { return Number(c.id) === id; });
            if (!carro) return;
            ESTADO.carroId = id;
            preencherVeiculoDoCarro(carro);
            aplicarLimitesDoCarro(carro);
            renderCampos();
            renderValidacaoVeiculo([]);
            ESTADO.stage = 'input';
            ESTADO.finalValues = null;
            renderPipeline();
            renderResultado();
        });
    }

    async function iniciar() {
        bindEventos();
        try {
            const [carros, limites] = await Promise.all([
                apiGet('/api/cars'),
                apiGet('/api/limits')
            ]);
            ESTADO.carros = Array.isArray(carros) ? carros : [];
            ESTADO.limites = limites || {};

            const select = $('#carro-select');
            select.innerHTML = '';
            ESTADO.carros.forEach(function (c) {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = c.nome || ('Carro ' + c.id);
                select.appendChild(opt);
            });

            const ativo = ESTADO.carros.find(function (c) { return Number(c.id) === Number(limites.activeCarId); }) || ESTADO.carros[0];
            if (ativo) {
                ESTADO.carroId = Number(ativo.id);
                select.value = String(ativo.id);
                ESTADO.fields = camposPadrao(ativo.limites || ESTADO.limites);
                preencherVeiculoDoCarro(ativo);
                aplicarLimitesDoCarro(ativo);
            } else {
                ESTADO.fields = camposPadrao(ESTADO.limites);
            }

            renderCampos();
            renderValidacaoVeiculo([]);
            renderPipeline();
            atualizarBadges();
        } catch (err) {
            toast('Erro ao carregar garagem: ' + err.message);
        }
    }

    document.addEventListener('DOMContentLoaded', iniciar);
})();
