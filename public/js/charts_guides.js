// Inicialização do gráfico de penalidade contínua do Delta de Rolagem usando ChartJS
const elChartRolagem = document.getElementById('chartRolagem');
if (elChartRolagem && typeof Chart !== 'undefined') {
    const ctx = elChartRolagem.getContext('2d');

    const labelsDelta = [];
    const dataPenalidade = [];
    for (let i = -0.3; i <= 0.3; i += 0.02) {
        labelsDelta.push(i.toFixed(2));
        let pen = 0;
        if (i > 0) pen = Math.min(1, (i / 0.25));
        else if (i < 0) pen = Math.min(1, (Math.abs(i) / 0.20));
        dataPenalidade.push(Math.round(100 - (pen * 100)));
    }

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labelsDelta,
            datasets: [{
                label: 'Eficiência Dinâmica do Chassi (%)',
                data: dataPenalidade,
                borderColor: '#e5e5e5',
                backgroundColor: 'rgba(229, 229, 229, 0.08)',
                borderWidth: 2,
                pointRadius: 0,
                fill: true,
                tension: 0.2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { color: '#1f1f1f' },
                    ticks: { color: '#737373' },
                    title: { display: true, text: 'Delta (Rigidez Relativa - Carga de Peso)', color: '#a3a3a3', font: { size: 10 } }
                },
                y: {
                    grid: { color: '#1f1f1f' },
                    ticks: { color: '#737373' },
                    min: 0, max: 100,
                    title: { display: true, text: 'Score do Módulo', color: '#a3a3a3', font: { size: 10 } }
                }
            }
        }
    });
}

function calcularSimTração() {
    const elTorque = document.getElementById('calc_torque');
    const elCarga = document.getElementById('calc_carga');
    const elRes = document.getElementById('res_tracao');
    if (!elTorque || !elCarga || !elRes) return;

    const torque = parseFloat(elTorque.value) || 0;
    const carga = parseFloat(elCarga.value) || 1;
    const mu = 0.95;

    const torqueMaxSemSpin = mu * carga * 0.033;
    const ratioTracao = torque / torqueMaxSemSpin;

    let status = "Estável";
    let cor = "text-emerald-400";
    if (ratioTracao > 1.10) { status = "No Limite"; cor = "text-amber-400"; }
    if (ratioTracao > 1.45) { status = "Wheelspin Crítico"; cor = "text-red-400"; }

    elRes.innerHTML = `Razão: <span class="font-bold text-neutral-100">${ratioTracao.toFixed(2)}</span> | Status: <span class="${cor} font-bold">${status}</span>`;
}

if (document.getElementById('calc_torque')) {
    calcularSimTração();
}