let currentUser = null;
let currentRole = null;
let confirmCallback = null;

const regras = {
    cargaDiaria: 8, cargaSemanal: 44, toleranciaMinutos: 10,
    heUtilPercent: 50, heDomingoPercent: 100, limiteHE: 40, descontoFalta: 100
};

let colaboradores = [
    { id: 1, nome: 'Ana Silva', cpf: '123.456.789-00', email: 'ana@empresa.com', cargo: 'Desenvolvedora', salarioBase: 5000, cargaHoraria: 8, admissao: '2024-03-01', banco: 'Itau - 1234 / CC 56789-0', ativo: true },
    { id: 2, nome: 'Carlos Santos', cpf: '987.654.321-00', email: 'carlos@empresa.com', cargo: 'Designer', salarioBase: 4000, cargaHoraria: 8, admissao: '2024-01-15', banco: 'Bradesco - 4321 / CC 98765-0', ativo: true },
    { id: 3, nome: 'Mariana Costa', cpf: '456.789.123-00', email: 'mariana@empresa.com', cargo: 'Analista', salarioBase: 4500, cargaHoraria: 6, admissao: '2024-06-01', banco: 'Nubank - 0001 / CC 123456789-0', ativo: true }
];

let registros = [];
let holerites = [];

// Modais Customizados
function showConfirm(msg, callback) {
    document.getElementById('confirm-msg').textContent = msg;
    confirmCallback = callback;
    document.getElementById('modal-confirm').classList.remove('hidden');
}

function closeConfirm(result) {
    document.getElementById('modal-confirm').classList.add('hidden');
    if (result && confirmCallback) confirmCallback();
    confirmCallback = null;
}

function limparDadosDemonstracao() {
    showConfirm('Isso apagará TODOS os colaboradores e registros de demonstração. Deseja continuar?', () => {
        colaboradores = [];
        registros = [];
        holerites = [];
        showToast('Dados de demonstração limpos! Agora você pode começar com dados reais.');
        if (currentRole === 'gestor') {
            atualizarDashboard();
            carregarColaboradores();
            filtrarRegistros();
            filtrarHolerites();
        }
    });
}

function abrirEditarPonto(registroId) {
    const reg = registros.find(r => r.id == registroId);
    if (!reg) return;
    const colab = colaboradores.find(c => c.id === reg.colaboradorId);
    document.getElementById('edit-registro-id').value = reg.id;
    document.getElementById('edit-colaborador-nome').textContent = colab ? colab.nome : 'Desconhecido';
    document.getElementById('edit-data').value = reg.data;
    document.getElementById('edit-entrada').value = reg.entrada || '';
    document.getElementById('edit-saida').value = reg.saida || '';
    document.getElementById('edit-motivo').value = reg.motivo || '';
    openModal('modal-editar-ponto');
}

function salvarEdicaoPonto() {
    const id = parseFloat(document.getElementById('edit-registro-id').value);
    const reg = registros.find(r => r.id === id);
    if (!reg) return;
    const entrada = document.getElementById('edit-entrada').value;
    const saida = document.getElementById('edit-saida').value;
    const motivo = document.getElementById('edit-motivo').value;
    
    if (!entrada || !saida) {
        showToast('Preencha entrada e saída!');
        return;
    }
    
    reg.entrada = entrada;
    reg.saida = saida;
    reg.motivo = motivo;
    reg.tipo = 'manual';
    
    closeModal('modal-editar-ponto');
    filtrarRegistros();
    showToast('Registro atualizado com sucesso!');
}

function excluirRegistro() {
    const id = parseFloat(document.getElementById('edit-registro-id').value);
    showConfirm('Tem certeza que deseja excluir este registro?', () => {
        registros = registros.filter(r => r.id !== id);
        closeModal('modal-editar-ponto');
        filtrarRegistros();
        showToast('Registro excluído!');
    });
}

function gerarDadosExemplo() {
    const hoje = new Date();
    const mesAtual = hoje.getMonth();
    const anoAtual = hoje.getFullYear();
    colaboradores.forEach(colab => {
        for (let dia = 1; dia <= hoje.getDate(); dia++) {
            const data = new Date(anoAtual, mesAtual, dia);
            const entrada = new Date(data);
            entrada.setHours(8 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 30), 0);
            const saida = new Date(data);
            const horasExtras = Math.random() > 0.7 ? Math.floor(Math.random() * 3) + 1 : 0;
            saida.setHours(17 + horasExtras, Math.floor(Math.random() * 30), 0);
            registros.push({
                id: Date.now() + Math.random(), colaboradorId: colab.id,
                data: formatDateISO(data), entrada: formatTime(entrada), saida: formatTime(saida),
                tipo: 'automatico', motivo: null
            });
        }
    });
}

function formatDateISO(date) { return date.toISOString().split('T')[0]; }
function formatDateBR(dateStr) { const [ano, mes, dia] = dateStr.split('-'); return dia + '/' + mes + '/' + ano; }
function formatTime(date) { return date.toTimeString().slice(0, 5); }
function parseTime(timeStr) { const [h, m] = timeStr.split(':'); return parseInt(h) + parseInt(m) / 60; }
function horasParaMinutos(horas) { const h = Math.floor(horas); const m = Math.round((horas - h) * 60); return h + 'h ' + (m < 10 ? '0' : '') + m + 'm'; }
function calcularDiferencaHoras(entrada, saida) { return parseTime(saida) - parseTime(entrada); }

function calcularHEDoDia(dataStr, diffHoras, cargaHoraria) {
    const dataObj = new Date(dataStr + 'T12:00:00'); 
    const diaSemana = dataObj.getDay();
    
    if (diaSemana === 0 || diaSemana === 6) {
        return diffHoras; 
    } else {
        return Math.max(0, diffHoras - cargaHoraria);
    }
}

function calcularINSS(salario) {
    if (salario <= 1518.00) return salario * 0.075;
    if (salario <= 2793.88) return salario * 0.09;
    if (salario <= 4190.83) return salario * 0.12;
    if (salario <= 8157.97) return salario * 0.14;
    return 1042.22;
}

function login(role) {
    currentRole = role;
    if (role === 'gestor') {
        currentUser = { nome: 'Gestor', email: 'gestor@empresa.com', id: 0 };
    } else {
        if (colaboradores.length === 0) {
            showToast('Nenhum colaborador cadastrado! O gestor precisa cadastrar colaboradores primeiro.');
            return;
        }
        currentUser = colaboradores[0];
    }
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    document.getElementById('user-role').textContent = role === 'gestor' ? 'Gestor' : currentUser.nome;
    if (role === 'gestor') {
        document.getElementById('gestor-nav').classList.remove('hidden');
        document.getElementById('colaborador-nav').classList.add('hidden');
        showSection('dashboard');
        atualizarDashboard();
    } else {
        document.getElementById('gestor-nav').classList.add('hidden');
        document.getElementById('colaborador-nav').classList.remove('hidden');
        showSection('meu-ponto');
        atualizarPontoTela();
    }
    iniciarRelogio();
}

function logout() {
    currentUser = null; currentRole = null;
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
}

function showSection(sectionId) {
    document.querySelectorAll('.section-content').forEach(s => s.classList.add('hidden'));
    document.getElementById(sectionId).classList.remove('hidden');
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('text-blue-600', 'border-b-2', 'border-blue-600', 'text-emerald-600', 'border-emerald-600');
        btn.classList.add('text-gray-500');
    });
    const activeBtn = document.getElementById('nav-' + sectionId);
    if (activeBtn) {
        activeBtn.classList.remove('text-gray-500');
        if (currentRole === 'gestor') activeBtn.classList.add('text-blue-600', 'border-b-2', 'border-blue-600');
        else activeBtn.classList.add('text-emerald-600', 'border-b-2', 'border-emerald-600');
    }
    if (sectionId === 'colaboradores') carregarColaboradores();
    if (sectionId === 'registros') { carregarFiltroColab(); filtrarRegistros(); }
    if (sectionId === 'holerites-gestor') { carregarFiltroHolerite(); filtrarHolerites(); }
    if (sectionId === 'meus-registros') carregarMeusRegistros();
    if (sectionId === 'meu-holerite') carregarMeuHolerite();
}

function iniciarRelogio() {
    function update() {
        const now = new Date();
        document.getElementById('current-time').textContent = now.toLocaleTimeString('pt-BR');
        document.getElementById('current-date').textContent = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const pontoHora = document.getElementById('ponto-hora-atual');
        if (pontoHora) pontoHora.textContent = now.toLocaleTimeString('pt-BR');
        const pontoData = document.getElementById('ponto-data-atual');
        if (pontoData) pontoData.textContent = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }
    update();
    setInterval(update, 1000);
}

function atualizarDashboard() {
    const totalAtivos = colaboradores.filter(c => c.ativo).length;
    document.getElementById('dash-total-colab').textContent = totalAtivos;
    
    if (totalAtivos === 0) {
        document.getElementById('dash-atividade').innerHTML = '<div class="p-8 text-center"><div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4"><svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0z"></path></svg></div><p class="text-gray-500 font-medium">Nenhum colaborador cadastrado</p><p class="text-sm text-gray-400 mt-1">Vá em "Colaboradores" para adicionar</p></div>';
        document.getElementById('dash-balance-chart').innerHTML = '<div class="p-8 text-center text-gray-400"><p>Sem dados para exibir</p></div>';
        document.getElementById('dash-trabalhando').textContent = 0;
        document.getElementById('dash-horas-extras').textContent = '0h';
        document.getElementById('dash-folha').textContent = 'R$ 0,00';
        return;
    }
    
    const hoje = formatDateISO(new Date());
    const regsHoje = registros.filter(r => r.data === hoje && r.saida === null);
    document.getElementById('dash-trabalhando').textContent = regsHoje.length;
    
    let totalHE = 0, totalFolha = 0;
    colaboradores.forEach(c => {
        const mesAtual = new Date().toISOString().slice(0, 7);
        const regs = registros.filter(r => r.colaboradorId === c.id && r.data.startsWith(mesAtual));
        let heMes = 0;
        regs.forEach(r => {
            if (r.entrada && r.saida) {
                const total = calcularDiferencaHoras(r.entrada, r.saida);
                heMes += calcularHEDoDia(r.data, total, c.cargaHoraria);
            }
        });
        totalHE += heMes; totalFolha += c.salarioBase;
    });
    document.getElementById('dash-horas-extras').textContent = horasParaMinutos(totalHE);
    document.getElementById('dash-folha').textContent = 'R$ ' + totalFolha.toLocaleString('pt-BR', {minimumFractionDigits:2});

    const atividadeDiv = document.getElementById('dash-atividade');
    const recentes = [...registros].sort((a, b) => b.id - a.id).slice(0, 10);
    if (recentes.length === 0) {
        atividadeDiv.innerHTML = '<p class="text-gray-400 text-sm">Nenhuma atividade recente</p>';
    } else {
        atividadeDiv.innerHTML = recentes.map(r => {
            const colab = colaboradores.find(c => c.id === r.colaboradorId);
            const tipo = r.saida ? 'saída' : 'entrada';
            const hora = r.saida || r.entrada;
            return '<div class="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"><div class="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600">' + (colab ? colab.nome.charAt(0) : '?') + '</div><div class="flex-1"><p class="text-sm font-medium text-gray-900">' + (colab ? colab.nome : 'Desconhecido') + '</p><p class="text-xs text-gray-500">' + (tipo === 'entrada' ? 'Registrou entrada' : 'Registrou saída') + ' às ' + hora + '</p></div><span class="text-xs text-gray-400">' + formatDateBR(r.data) + '</span></div>';
        }).join('');
    }

    const chartDiv = document.getElementById('dash-balance-chart');
    const dias = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); dias.push(d); }
    chartDiv.innerHTML = dias.map(d => {
        const dataStr = formatDateISO(d);
        const diaRegs = registros.filter(r => r.data === dataStr && r.entrada && r.saida);
        let totalHoras = 0;
        diaRegs.forEach(r => totalHoras += calcularDiferencaHoras(r.entrada, r.saida));
        const pct = Math.min((totalHoras / 8) * 100, 100);
        const diaNome = d.toLocaleDateString('pt-BR', { weekday: 'short' });
        return '<div class="flex items-center gap-3"><span class="text-xs text-gray-500 w-8 text-right">' + diaNome + '</span><div class="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden"><div class="h-full bg-blue-500 rounded-full transition-all" style="width:' + pct + '%"></div></div><span class="text-xs text-gray-600 w-12">' + horasParaMinutos(totalHoras) + '</span></div>';
    }).join('');
}

function carregarColaboradores() {
    const tbody = document.getElementById('tabela-colaboradores');
    tbody.innerHTML = colaboradores.map(c => 
        '<tr class="hover:bg-gray-50 transition"><td class="px-6 py-4"><div class="flex items-center gap-3"><div class="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600">' + c.nome.charAt(0) + '</div><div><p class="font-medium text-gray-900">' + c.nome + '</p><p class="text-xs text-gray-500">' + c.email + '</p></div></div></td><td class="px-6 py-4 text-sm text-gray-600">' + c.cargo + '</td><td class="px-6 py-4 text-sm font-medium text-gray-900">R$ ' + c.salarioBase.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</td><td class="px-6 py-4 text-sm text-gray-600">' + c.cargaHoraria + 'h/dia</td><td class="px-6 py-4"><span class="px-2 py-1 rounded-full text-xs font-medium ' + (c.ativo ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700') + '">' + (c.ativo ? 'Ativo' : 'Inativo') + '</span></td><td class="px-6 py-4"><button onclick="toggleColabStatus(' + c.id + ')" class="text-sm text-blue-600 hover:text-blue-800 font-medium">' + (c.ativo ? 'Desativar' : 'Ativar') + '</button></td></tr>'
    ).join('');
}

function salvarColaborador() {
    const nome = document.getElementById('colab-nome').value;
    const cpf = document.getElementById('colab-cpf').value;
    const email = document.getElementById('colab-email').value;
    const cargo = document.getElementById('colab-cargo').value;
    const salario = parseFloat(document.getElementById('colab-salario').value);
    const carga = parseFloat(document.getElementById('colab-carga').value);
    const admissao = document.getElementById('colab-admissao').value;
    const banco = document.getElementById('colab-banco').value;
    
    if (!nome || !cpf || !email || !cargo || !salario || !carga || !admissao) {
        showToast('Preencha todos os campos obrigatórios!'); return;
    }
    
    colaboradores.push({ id: Date.now(), nome: nome, cpf: cpf, email: email, cargo: cargo, salarioBase: salario, cargaHoraria: carga, admissao: admissao, banco: banco, ativo: true });
    closeModal('modal-novo-colab');
    carregarColaboradores();
    showToast('Colaborador cadastrado com sucesso!');
    
    document.getElementById('colab-nome').value = '';
    document.getElementById('colab-cpf').value = '';
    document.getElementById('colab-email').value = '';
    document.getElementById('colab-cargo').value = '';
    document.getElementById('colab-salario').value = '';
    document.getElementById('colab-banco').value = '';
}

function toggleColabStatus(id) {
    const colab = colaboradores.find(c => c.id === id);
    if (colab) { 
        colab.ativo = !colab.ativo; 
        carregarColaboradores(); 
        showToast('Colaborador ' + (colab.ativo ? 'ativado' : 'desativado') + '!'); 
    }
}

function carregarFiltroColab() {
    const select = document.getElementById('filtro-colab-registro');
    select.innerHTML = '<option value="">Todos os colaboradores</option>' + colaboradores.map(c => '<option value="' + c.id + '">' + c.nome + '</option>').join('');
    document.getElementById('filtro-mes-registro').value = new Date().toISOString().slice(0, 7);
}

function filtrarRegistros() {
    const colabId = document.getElementById('filtro-colab-registro').value;
    const mes = document.getElementById('filtro-mes-registro').value;
    let filtrados = registros;
    
    if (colabId) filtrados = filtrados.filter(r => r.colaboradorId == colabId);
    if (mes) filtrados = filtrados.filter(r => r.data.startsWith(mes));
    filtrados.sort((a, b) => new Date(b.data) - new Date(a.data));
    
    const tbody = document.getElementById('tabela-registros');
    if (filtrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-8 text-center text-gray-400">Nenhum registro encontrado</td></tr>';
        return;
    }
    
    tbody.innerHTML = filtrados.map(r => {
        const colab = colaboradores.find(c => c.id === r.colaboradorId);
        let total = '--:--', extras = '--:--';
        if (r.entrada && r.saida) {
            const diff = calcularDiferencaHoras(r.entrada, r.saida);
            total = horasParaMinutos(diff);
            const he = calcularHEDoDia(r.data, diff, colab ? colab.cargaHoraria : 8);
            extras = he > 0 ? horasParaMinutos(he) : '--:--';
        }
        return '<tr class="hover:bg-gray-50 transition"><td class="px-6 py-4 text-sm text-gray-900">' + formatDateBR(r.data) + '</td><td class="px-6 py-4 text-sm font-medium text-gray-900">' + (colab ? colab.nome : 'N/A') + '</td><td class="px-6 py-4 text-sm text-gray-600">' + (r.entrada || '--:--') + '</td><td class="px-6 py-4 text-sm text-gray-600">' + (r.saida || '--:--') + '</td><td class="px-6 py-4 text-sm font-medium text-gray-900">' + total + '</td><td class="px-6 py-4 text-sm text-amber-600 font-medium">' + extras + '</td><td class="px-6 py-4 flex items-center gap-3"><span class="px-2 py-1 rounded-full text-xs font-medium ' + (r.tipo === 'automatico' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700') + '">' + (r.tipo === 'automatico' ? 'Automático' : 'Manual') + '</span><button onclick="abrirEditarPonto(' + r.id + ')" class="text-gray-400 hover:text-blue-600 transition" title="Editar"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button></td></tr>';
    }).join('');
}

function carregarFiltroHolerite() {
    const select = document.getElementById('filtro-colab-holerite');
    select.innerHTML = '<option value="">Todos</option>' + colaboradores.map(c => '<option value="' + c.id + '">' + c.nome + '</option>').join('');
    document.getElementById('filtro-mes-holerite').value = new Date().toISOString().slice(0, 7);
}

function filtrarHolerites() {
    const colabId = document.getElementById('filtro-colab-holerite').value;
    const mes = document.getElementById('filtro-mes-holerite').value;
    let filtrados = holerites;
    
    if (colabId) filtrados = filtrados.filter(h => h.colaboradorId == colabId);
    if (mes) filtrados = filtrados.filter(h => h.mes === mes);
    
    const container = document.getElementById('lista-holerites');
    if (filtrados.length === 0) {
        container.innerHTML = '<div class="col-span-2 text-center py-12 text-gray-400">Nenhum holerite gerado para este período</div>';
        return;
    }
    container.innerHTML = filtrados.map(h => renderHoleriteCard(h)).join('');
}

function gerarTodosHolerites() {
    const mes = document.getElementById('filtro-mes-holerite').value;
    if (!mes) { showToast('Selecione um mês!'); return; }
    
    holerites = holerites.filter(h => h.mes !== mes);
    colaboradores.filter(c => c.ativo).forEach(c => {
        const h = gerarHolerite(c.id, mes);
        if (h) holerites.push(h);
    });
    
    filtrarHolerites();
    showToast('Holerites de ' + mes + ' gerados com sucesso!');
}

function gerarHolerite(colabId, mes) {
    const colab = colaboradores.find(c => c.id === colabId);
    if (!colab) return null;
    
    const regs = registros.filter(r => r.colaboradorId === colabId && r.data.startsWith(mes) && r.entrada && r.saida);
    let totalHoras = 0, totalHE50 = 0, totalHE100 = 0, diasTrabalhados = 0;
    
    regs.forEach(r => {
        const diff = calcularDiferencaHoras(r.entrada, r.saida);
        totalHoras += diff;
        diasTrabalhados++;
        
        const dataObj = new Date(r.data + 'T12:00:00');
        const diaSemana = dataObj.getDay();
        
        if (diaSemana === 0 || diaSemana === 6) {
            totalHE100 += diff;
        } else {
            totalHE50 += Math.max(0, diff - colab.cargaHoraria);
        }
    });
    
    const valorHora = colab.salarioBase / 220;
    const valorHE50 = totalHE50 * valorHora * (1 + regras.heUtilPercent / 100);
    const valorHE100 = totalHE100 * valorHora * (1 + regras.heDomingoPercent / 100);
    const valorHETotal = valorHE50 + valorHE100;
    
    const inss = calcularINSS(colab.salarioBase + valorHETotal);
    const liquido = colab.salarioBase + valorHETotal - inss;
    
    return {
        id: Date.now() + Math.random(), colaboradorId: colabId, mes: mes,
        colaborador: colab, totalHoras: totalHoras, totalHE50: totalHE50, totalHE100: totalHE100, 
        diasTrabalhados: diasTrabalhados,
        valorHE50: valorHE50, valorHE100: valorHE100, valorHETotal: valorHETotal, 
        inss: inss, liquido: liquido, salarioBase: colab.salarioBase
    };
}

function renderHoleriteCard(h) {
    const totalHEHoras = h.totalHE50 + h.totalHE100;
    return '<div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden"><div class="p-4 bg-gray-50 border-b border-gray-100 flex justify-between items-center"><div class="flex items-center gap-3"><div class="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-600">' + h.colaborador.nome.charAt(0) + '</div><div><p class="font-semibold text-gray-900">' + h.colaborador.nome + '</p><p class="text-xs text-gray-500">' + h.colaborador.cargo + '</p></div></div><span class="text-sm font-medium text-gray-500">' + h.mes + '</span></div><div class="p-4 space-y-2 text-sm"><div class="flex justify-between"><span class="text-gray-500">Salário Base</span><span class="font-medium">R$ ' + h.salarioBase.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</span></div><div class="flex justify-between"><span class="text-gray-500">Horas Extras (' + horasParaMinutos(totalHEHoras) + ')</span><span class="font-medium text-amber-600">+ R$ ' + h.valorHETotal.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</span></div><div class="flex justify-between"><span class="text-gray-500">INSS</span><span class="font-medium text-red-600">- R$ ' + h.inss.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</span></div><div class="border-t border-gray-100 pt-2 flex justify-between"><span class="font-semibold text-gray-900">Total a Receber</span><span class="font-bold text-emerald-600 text-lg">R$ ' + h.liquido.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</span></div></div></div>';
}

function salvarRegras() {
    regras.cargaDiaria = parseFloat(document.getElementById('regra-carga-diaria').value) || 8;
    regras.cargaSemanal = parseFloat(document.getElementById('regra-carga-semanal').value) || 44;
    regras.toleranciaMinutos = parseFloat(document.getElementById('regra-tolerancia').value) || 10;
    regras.heUtilPercent = parseFloat(document.getElementById('regra-he-util').value) || 50;
    regras.heDomingoPercent = parseFloat(document.getElementById('regra-he-domingo').value) || 100;
    regras.limiteHE = parseFloat(document.getElementById('regra-limite-he').value) || 40;
    regras.descontoFalta = parseFloat(document.getElementById('regra-desconto-falta').value) || 100;
    showToast('Regras salvas com sucesso!');
}

function atualizarPontoTela() {
    const hoje = formatDateISO(new Date());
    const regHoje = registros.find(r => r.colaboradorId === currentUser.id && r.data === hoje);
    const btnEntrada = document.getElementById('btn-entrada');
    const btnSaida = document.getElementById('btn-saida');
    const statusDiv = document.getElementById('ponto-status');

    if (regHoje && regHoje.saida) {
        btnEntrada.classList.add('hidden');
        btnSaida.classList.add('hidden');
        statusDiv.innerHTML = '<span class="inline-flex items-center px-4 py-2 rounded-full text-sm font-medium bg-gray-100 text-gray-600"><span class="w-2 h-2 bg-gray-400 rounded-full mr-2"></span>Jornada finalizada</span>';
        document.getElementById('resumo-entrada').textContent = regHoje.entrada;
        document.getElementById('resumo-saida').textContent = regHoje.saida;
        
        const total = calcularDiferencaHoras(regHoje.entrada, regHoje.saida);
        document.getElementById('resumo-total').textContent = horasParaMinutos(total);
        
        const he = calcularHEDoDia(regHoje.data, total, currentUser.cargaHoraria);
        document.getElementById('resumo-extras').textContent = he > 0 ? horasParaMinutos(he) : '--:--';
    } else if (regHoje && regHoje.entrada && !regHoje.saida) {
        btnEntrada.classList.add('hidden');
        btnSaida.classList.remove('hidden');
        statusDiv.innerHTML = '<span class="inline-flex items-center px-4 py-2 rounded-full text-sm font-medium bg-emerald-100 text-emerald-700"><span class="w-2 h-2 bg-emerald-500 rounded-full mr-2 animate-pulse"></span>Trabalhando</span>';
        document.getElementById('resumo-entrada').textContent = regHoje.entrada;
        document.getElementById('resumo-saida').textContent = '--:--';
        document.getElementById('resumo-total').textContent = '--:--';
        document.getElementById('resumo-extras').textContent = '--:--';
    } else {
        btnEntrada.classList.remove('hidden');
        btnSaida.classList.add('hidden');
        statusDiv.innerHTML = '<span class="inline-flex items-center px-4 py-2 rounded-full text-sm font-medium bg-gray-100 text-gray-600"><span class="w-2 h-2 bg-gray-400 rounded-full mr-2"></span>Fora de serviço</span>';
        document.getElementById('resumo-entrada').textContent = '--:--';
        document.getElementById('resumo-saida').textContent = '--:--';
        document.getElementById('resumo-total').textContent = '--:--';
        document.getElementById('resumo-extras').textContent = '--:--';
    }
}

function baterPonto(tipo) {
    const hoje = formatDateISO(new Date());
    const agora = new Date();
    const horaAtual = formatTime(agora);

    if (tipo === 'entrada') {
        const existente = registros.find(r => r.colaboradorId === currentUser.id && r.data === hoje);
        if (existente) {
            showToast('Você já registrou entrada hoje!');
            return;
        }
        registros.push({
            id: Date.now(), colaboradorId: currentUser.id, data: hoje,
            entrada: horaAtual, saida: null, tipo: 'automatico', motivo: null
        });
        showToast('Entrada registrada: ' + horaAtual);
    } else {
        const reg = registros.find(r => r.colaboradorId === currentUser.id && r.data === hoje && !r.saida);
        if (!reg) {
            showToast('Nenhuma entrada em aberto encontrada!');
            return;
        }
        reg.saida = horaAtual;
        showToast('Saída registrada: ' + horaAtual);
    }
    atualizarPontoTela();
}

function carregarMeusRegistros() {
    const mes = document.getElementById('meu-filtro-mes').value;
    let filtrados = registros.filter(r => r.colaboradorId === currentUser.id);
    if (mes) filtrados = filtrados.filter(r => r.data.startsWith(mes));
    filtrados.sort((a, b) => new Date(b.data) - new Date(a.data));
    
    const tbody = document.getElementById('tabela-meus-registros');
    if (filtrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="px-6 py-8 text-center text-gray-400">Nenhum registro encontrado</td></tr>';
        return;
    }
    
    tbody.innerHTML = filtrados.map(r => {
        let total = '--:--', extras = '--:--', status = '<span class="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">Incompleto</span>';
        if (r.entrada && r.saida) {
            const diff = calcularDiferencaHoras(r.entrada, r.saida);
            total = horasParaMinutos(diff);
            
            const he = calcularHEDoDia(r.data, diff, currentUser.cargaHoraria);
            
            extras = he > 0 ? horasParaMinutos(he) : '--:--';
            status = '<span class="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">Completo</span>';
        } else if (r.entrada && !r.saida) {
            status = '<span class="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">Em andamento</span>';
        }
        return '<tr class="hover:bg-gray-50 transition"><td class="px-6 py-4 text-sm text-gray-900">' + formatDateBR(r.data) + '</td><td class="px-6 py-4 text-sm text-gray-600">' + (r.entrada || '--:--') + '</td><td class="px-6 py-4 text-sm text-gray-600">' + (r.saida || '--:--') + '</td><td class="px-6 py-4 text-sm font-medium text-gray-900">' + total + '</td><td class="px-6 py-4 text-sm text-amber-600 font-medium">' + extras + '</td><td class="px-6 py-4">' + status + '</td></tr>';
    }).join('');
}

function salvarRegistroManual() {
    const data = document.getElementById('manual-data').value;
    const entrada = document.getElementById('manual-entrada').value;
    const saida = document.getElementById('manual-saida').value;
    const motivo = document.getElementById('manual-motivo').value;
    
    if (!data || !entrada || !saida) {
        showToast('Preencha data, entrada e saída!'); return;
    }
    
    const existente = registros.find(r => r.colaboradorId === currentUser.id && r.data === data);
    if (existente) {
        showToast('Já existe um registro para esta data!'); return;
    }
    
    registros.push({
        id: Date.now(), colaboradorId: currentUser.id, data: data,
        entrada: entrada, saida: saida, tipo: 'manual', motivo: motivo
    });
    
    closeModal('modal-registro-manual');
    carregarMeusRegistros();
    showToast('Registro manual salvo!');
    
    document.getElementById('manual-data').value = '';
    document.getElementById('manual-entrada').value = '';
    document.getElementById('manual-saida').value = '';
    document.getElementById('manual-motivo').value = '';
}

function carregarMeuHolerite() {
    const mes = document.getElementById('meu-holerite-mes').value;
    if (!mes) {
        document.getElementById('holerite-container').innerHTML = '<div class="text-center py-12 text-gray-400">Selecione um mês para visualizar o holerite</div>';
        return;
    }
    
    const h = gerarHolerite(currentUser.id, mes);
    if (!h || h.diasTrabalhados === 0) {
        document.getElementById('holerite-container').innerHTML = '<div class="text-center py-12 text-gray-400">Nenhum registro de ponto encontrado para este período</div>';
        return;
    }
    
    document.getElementById('holerite-container').innerHTML = renderHoleriteCompleto(h);
}

function renderHoleriteCompleto(h) {
    let linhasHE = '';
    if (h.totalHE50 > 0) {
        linhasHE += '<tr class="border-b border-gray-200"><td class="py-2">Horas Extras (' + regras.heUtilPercent + '%)</td><td class="text-right">' + horasParaMinutos(h.totalHE50) + '</td><td class="text-right">R$ ' + h.valorHE50.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</td><td class="text-right">-</td></tr>';
    }
    if (h.totalHE100 > 0) {
        linhasHE += '<tr class="border-b border-gray-200"><td class="py-2">Horas Extras (' + regras.heDomingoPercent + '%)</td><td class="text-right">' + horasParaMinutos(h.totalHE100) + '</td><td class="text-right">R$ ' + h.valorHE100.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</td><td class="text-right">-</td></tr>';
    }

    return '<div class="holerite-print rounded-xl"><div class="text-center mb-6"><h2 class="text-2xl font-bold text-gray-900">RECIBO DE PAGAMENTO</h2><p class="text-sm text-gray-500">Referência: ' + h.mes + '</p></div><div class="grid grid-cols-2 gap-4 mb-6 text-sm"><div><p class="text-gray-500">Empregador</p><p class="font-semibold">Empresa PontoPro LTDA</p><p class="text-gray-500">CNPJ: 12.345.678/0001-90</p></div><div><p class="text-gray-500">Colaborador</p><p class="font-semibold">' + h.colaborador.nome + '</p><p class="text-gray-500">Cargo: ' + h.colaborador.cargo + '</p></div></div><table class="w-full text-sm mb-6"><thead><tr class="border-b-2 border-gray-800"><th class="text-left py-2">Descrição</th><th class="text-right py-2">Referência</th><th class="text-right py-2">Vencimentos</th><th class="text-right py-2">Descontos</th></tr></thead><tbody><tr class="border-b border-gray-200"><td class="py-2">Salário Base</td><td class="text-right">220h</td><td class="text-right">R$ ' + h.salarioBase.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</td><td class="text-right">-</td></tr>' + linhasHE + '<tr class="border-b border-gray-200"><td class="py-2">INSS</td><td class="text-right">-</td><td class="text-right">-</td><td class="text-right text-red-600">R$ ' + h.inss.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</td></tr></tbody></table><div class="flex justify-between items-center border-t-2 border-gray-800 pt-4"><div><p class="text-sm text-gray-500">Total de Vencimentos</p><p class="font-bold text-lg">R$ ' + (h.salarioBase + h.valorHETotal).toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</p></div><div class="text-right"><p class="text-sm text-gray-500">Total de Descontos</p><p class="font-bold text-lg text-red-600">R$ ' + h.inss.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</p></div></div><div class="mt-6 p-4 bg-emerald-50 rounded-lg text-center"><p class="text-sm text-gray-600">Valor Líquido a Receber</p><p class="text-3xl font-bold text-emerald-600">R$ ' + h.liquido.toLocaleString('pt-BR', {minimumFractionDigits:2}) + '</p></div><div class="mt-6 text-xs text-gray-400 text-center"><p>Dias trabalhados: ' + h.diasTrabalhados + ' | Carga horária: ' + h.colaborador.cargaHoraria + 'h/dia</p><p>Banco: ' + (h.colaborador.banco || 'Não informado') + '</p></div></div>';
}

function baixarPDF() {
    window.print();
}

function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-msg').textContent = msg;
    toast.classList.remove('translate-y-20', 'opacity-0');
    setTimeout(() => {
        toast.classList.add('translate-y-20', 'opacity-0');
    }, 3000);
}

// Inicializa a demonstração
gerarDadosExemplo();