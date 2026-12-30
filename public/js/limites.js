let carrosCadastrados = [];
let carroSelecionadoId = null;

const camposLimites = [
    'pneuDiantMin', 'pneuDiantMax', 'pneuTrasMin', 'pneuTrasMax',
    'pneuMin', 'pneuMax',
    'camberDiantMin', 'camberDiantMax', 'camberTrasMin', 'camberTrasMax',
    'camberMin', 'camberMax',
    'toeDiantMin', 'toeDiantMax', 'toeTrasMin', 'toeTrasMax',
    'toeMin', 'toeMax',
    'casterMin', 'casterMax',
    'arbDiantMin', 'arbDiantMax', 'arbTrasMin', 'arbTrasMax',
    'arbMin', 'arbMax',
    'molaDiantMin', 'molaDiantMax', 'molaTrasMin', 'molaTrasMax',
    'alturaDiantMin', 'alturaDiantMax', 'alturaTrasMin', 'alturaTrasMax',
    'retornoDiantMin', 'retornoDiantMax', 'retornoTrasMin', 'retornoTrasMax',
    'retornoMin', 'retornoMax',
    'compDiantMin', 'compDiantMax', 'compTrasMin', 'compTrasMax',
    'compMin', 'compMax',
    'aeroDiantMin', 'aeroDiantMax', 'aeroTrasMin', 'aeroTrasMax',
    'freioBalancoMin', 'freioBalancoMax',
    'freioPressaoMin', 'freioPressaoMax',
    'diffMin', 'diffMax'
];

const paresValidacaoLimites = [
    { min: 'pneuMin', max: 'pneuMax', label: 'Pressão dos Pneus (bar)' },
    { min: 'camberMin', max: 'camberMax', label: 'Cambagem (°)' },
    { min: 'toeMin', max: 'toeMax', label: 'Convergência / Toe (°)' },
    { min: 'casterMin', max: 'casterMax', label: 'Caster Dianteiro (°)' },
    { min: 'arbMin', max: 'arbMax', label: 'Barras Estabilizadoras' },
    { min: 'molaDiantMin', max: 'molaDiantMax', label: 'Molas Dianteiras (N/mm)' },
    { min: 'molaTrasMin', max: 'molaTrasMax', label: 'Molas Traseiras (N/mm)' },
    { min: 'alturaDiantMin', max: 'alturaDiantMax', label: 'Altura Dianteira (cm)' },
    { min: 'alturaTrasMin', max: 'alturaTrasMax', label: 'Altura Traseira (cm)' },
    { min: 'retornoMin', max: 'retornoMax', label: 'Rigidez do Retorno' },
    { min: 'compMin', max: 'compMax', label: 'Rigidez da Compressão' },
    { min: 'aeroDiantMin', max: 'aeroDiantMax', label: 'Aero Dianteira (kgf)' },
    { min: 'aeroTrasMin', max: 'aeroTrasMax', label: 'Aero Traseira (kgf)' },
    { min: 'freioPressaoMin', max: 'freioPressaoMax', label: 'Pressão de Frenagem (%)' }
];

window.onload = async () => {
    try {
        const [resLimits, resCars] = await Promise.all([
            fetch('/api/limits'),
            fetch('/api/cars')
        ]);
        const settings = await resLimits.json();
        carrosCadastrados = await resCars.json();

        const select = document.getElementById('selectCarroConfig');
        if (select) {
            select.innerHTML = '';
            carrosCadastrados.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = `${c.nome} (${c.potencia} ${c.unidadePotencia} / ${c.transmissao})`;
                select.appendChild(opt);
            });
        }

        const idInicial = settings.activeCarId || (carrosCadastrados[0] && carrosCadastrados[0].id);
        if (idInicial) {
            if (select) select.value = idInicial;
            selecionarCarroConfig(idInicial);
        }
    } catch (e) {
        console.error('Erro ao carregar configurações:', e);
    }
};

function selecionarCarroConfig(id) {
    const carro = carrosCadastrados.find(c => String(c.id) === String(id));
    if (!carro) return;
    carroSelecionadoId = carro.id;

    const setVal = (elId, val) => {
        const el = document.getElementById(elId);
        if (el && val !== undefined && val !== null) el.value = val;
    };

    setVal('cfg_nome', carro.nome);
    setVal('cfg_potencia', carro.potencia);
    setVal('cfg_unidadePotencia', carro.unidadePotencia || 'kW');
    setVal('cfg_torque', carro.torque);
    setVal('cfg_unidadeTorque', carro.unidadeTorque || 'Nm');
    setVal('cfg_peso', carro.peso);
    setVal('cfg_pesoDianteira', carro.pesoDianteira);
    setVal('cfg_cilindrada', carro.cilindrada);
    setVal('cfg_velocidadeMaxima', carro.velocidadeMaxima);
    setVal('cfg_transmissao', carro.transmissao);
    setVal('cfg_posicaoMotor', carro.posicaoMotor);
    setVal('cfg_acel0a97', carro.acel0a97);
    setVal('cfg_acel0a161', carro.acel0a161);
    setVal('cfg_gLateral', carro.gLateral || 1.32);
    setVal('cfg_tipoPneu', carro.tipoPneu || 'Semi-Slick');
    setVal('cfg_estiloPilotagem', carro.estiloPilotagem || 'Circuito e Rua');
    setVal('cfg_usoUrbano', carro.usoUrbano ? '1' : '0');

    const lim = carro.limites || {};
    camposLimites.forEach(chave => {
        setVal(chave, lim[chave]);
    });
    validarFormularioLimites();
}

function validarFormularioLimites() {
    const erros = [];
    paresValidacaoLimites.forEach(par => {
        const elMin = document.getElementById(par.min);
        const elMax = document.getElementById(par.max);
        if (!elMin || !elMax) return;
        const vMin = parseFloat(elMin.value);
        const vMax = parseFloat(elMax.value);
        if (!Number.isNaN(vMin) && !Number.isNaN(vMax) && vMin > vMax) {
            erros.push(`${par.label}: Mínimo (${vMin}) maior que Máximo (${vMax})`);
            elMin.classList.add('border-red-500');
            elMax.classList.add('border-red-500');
        } else {
            elMin.classList.remove('border-red-500');
            elMax.classList.remove('border-red-500');
        }
    });

    const box = document.getElementById('saveResult');
    if (box) {
        if (erros.length > 0) {
            box.innerHTML = `<div class="status-badge status-danger">${erros.join(' | ')}</div>`;
        } else {
            box.innerHTML = '';
        }
    }
    return erros.length === 0;
}

function prepararNovoCarroConfig() {
    carroSelecionadoId = null;
    const elNome = document.getElementById('cfg_nome');
    if (elNome) {
        elNome.value = '';
        elNome.focus();
    }
    if (typeof AppCore !== 'undefined') {
        AppCore.showToast('Preencha a ficha técnica base e os limites mínimos/máximos do novo veículo.', 'info');
    }
}

async function salvarLimites(redirecionar = true) {
    if (!validarFormularioLimites()) {
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Corrija os limites onde o valor Mínimo excede o Máximo.', 'error');
        }
        return false;
    }

    const limites = {};
    camposLimites.forEach(chave => {
        const el = document.getElementById(chave);
        if (el && el.value !== '') {
            const num = parseFloat(el.value);
            if (!Number.isNaN(num)) limites[chave] = num;
        }
    });
    if (limites.freioBalancoMin === undefined) limites.freioBalancoMin = 0;
    if (limites.freioBalancoMax === undefined) limites.freioBalancoMax = 100;

    const gVal = (id) => document.getElementById(id)?.value;
    const payloadCarro = {
        nome: (gVal('cfg_nome') || 'Veículo Customizado').trim(),
        potencia: parseFloat(gVal('cfg_potencia')) || 955,
        unidadePotencia: gVal('cfg_unidadePotencia') || 'kW',
        torque: parseFloat(gVal('cfg_torque')) || 1069,
        unidadeTorque: gVal('cfg_unidadeTorque') || 'Nm',
        peso: parseFloat(gVal('cfg_peso')) || 1449,
        pesoDianteira: parseFloat(gVal('cfg_pesoDianteira')) || 55,
        cilindrada: parseFloat(gVal('cfg_cilindrada')) || 5.40,
        velocidadeMaxima: parseFloat(gVal('cfg_velocidadeMaxima')) || 394,
        transmissao: gVal('cfg_transmissao') || 'AWD',
        posicaoMotor: gVal('cfg_posicaoMotor') || 'Dianteiro',
        acel0a97: parseFloat(gVal('cfg_acel0a97')) || 1.750,
        acel0a161: parseFloat(gVal('cfg_acel0a161')) || 3.567,
        gLateral: parseFloat(gVal('cfg_gLateral')) || 1.32,
        tipoPneu: gVal('cfg_tipoPneu') || 'Semi-Slick',
        estiloPilotagem: gVal('cfg_estiloPilotagem') || 'Circuito e Rua',
        usoUrbano: gVal('cfg_usoUrbano') === '1',
        limites
    };

    try {
        const urlCarro = carroSelecionadoId ? `/api/cars/${carroSelecionadoId}` : '/api/cars';
        const metodoCarro = carroSelecionadoId ? 'PUT' : 'POST';

        const resCarro = await fetch(urlCarro, {
            method: metodoCarro,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payloadCarro)
        });
        const dataCarro = await resCarro.json();
        const activeCarId = dataCarro?.carro?.id || carroSelecionadoId || 1;

        await fetch('/api/limits', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...limites,
                activeCarId
            })
        });

        const box = document.getElementById('saveResult');
        if (box) {
            box.innerHTML = `<div class="status-badge status-success">Ficha técnica e limites sincronizados com sucesso.</div>`;
        }
        if (typeof AppCore !== 'undefined') {
            AppCore.showToast('Ficha técnica e limites sincronizados com sucesso.', 'success');
        }

        if (redirecionar) {
            window.location.href = '/bancada?visao=tuning';
        }
        return true;
    } catch (e) {
        console.error('Erro ao salvar carro e limites:', e);
        const box = document.getElementById('saveResult');
        if (box) {
            box.innerHTML = `<div class="status-badge status-danger">Erro ao salvar configurações no servidor.</div>`;
        }
        return false;
    }
}