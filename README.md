PontoPro - Sistema de Controle de Ponto

Este repositório contém o código-fonte do PontoPro, um sistema web para gestão de ponto de colaboradores e cálculo automático de horas extras e recibos de pagamento (holerites).

📁 Estrutura de Diretórios Recomendada

Para organizar o projeto no GitHub e prepará-lo para o Firebase, vamos migrar do formato "arquivo único" (index.html) para a seguinte arquitetura modular:

ponto-pro/
├── index.html              # Interface do usuário (HTML estrutural e Tailwind)
├── css/
│   └── styles.css          # Estilos customizados (impressão, animações)
├── js/
│   ├── app.js              # Lógica de interface (modais, navegação, relógio)
│   ├── auth.js             # (Futuro) Autenticação do Firebase (Login/Logout)
│   ├── firestore.js        # (Futuro) Funções de CRUD (Salvar/Ler dados do banco)
│   └── regras.js           # Motor de cálculo matemático (H.E., INSS, etc.)
├── assets/
│   ├── img/                # Logotipos e ícones
│   └── docs/               # Modelos em PDF ou exemplos
├── .gitignore              # Arquivos que o Git deve ignorar (node_modules, chaves locais)
└── README.md               # Documentação do projeto


🗄️ Modelagem de Dados Prevista (Firebase Firestore)

Quando integrarmos o Firestore, abandonaremos os arrays em memória e usaremos coleções (Collections) e documentos (Documents):

1. users (Coleção): Dados dos colaboradores.

    - uid (ID gerado pela Autenticação do Firebase)

    - nome, cpf, email, cargo, salarioBase, cargaHoraria, role (gestor/colaborador)

2. pontos (Coleção): Os registros diários.

    - colaboradorId, data, entrada, saida, tipo (manual/auto), motivo

3. configuracoes (Coleção): Regras de negócio globais.

    - id: 'regras_gerais' -> Armazena as porcentagens de H.E., tabelas de INSS, etc.

🚀 Sugestões de Evolução e Novos Recursos (Roadmap)

Aqui estão sugestões do que podemos acrescentar ao PontoPro para torná-lo um sistema robusto de RH de ponta a ponta:

FASE 1: Banco de Dados e Segurança (Prioridade)

- [ ] Login Real com Firebase Auth: Substituir o login simulado por e-mail e senha reais. Ninguém acessa os dados sem estar autenticado.

- [ ] Separação de Permissões: O colaborador não pode, de forma alguma, alterar o código no navegador para ver os dados de outros funcionários. O Firebase cuidará dessa segurança (Security Rules).

- [ ] Persistência na Nuvem: Os registros de ponto nunca mais serão perdidos ao fechar a aba.

FASE 2: Controle de Fraude e Precisão

- [ ] Geolocalização GPS: Ao clicar em "Bater Ponto", o sistema captura a localização (Latitude/Longitude) do celular do colaborador para garantir que ele está na empresa (ou no raio permitido de home office).

- [ ] Foto no momento do Ponto: Habilitar a câmera do celular para tirar uma selfie rápida de autenticação ao registrar a entrada/saída.

- [ ] Bloqueio de IP/Rede: Permitir bater o ponto apenas se estiver conectado ao Wi-Fi da empresa (opcional para home office).

FASE 3: Gestão Completa de RH

- [ ] Módulo de Atestados e Férias: Uma nova aba para o colaborador enviar foto de atestados médicos ou solicitar dias de folga/férias. O gestor recebe e aprova.

- [ ] Gestão de Banco de Horas: Em vez de pagar horas extras em dinheiro no holerite, acumular em um banco para compensação de dias.

- [ ] Exportação para Contabilidade: Botão para o Gestor exportar as folhas de ponto e holerites em arquivo Excel (CSV) ou remessa contábil.

- [ ] Comprovante por E-mail: Assim que o ponto é batido, o colaborador recebe um e-mail de comprovação (pode ser feito com Firebase Extensions).

FASE 4: Experiência do Usuário (UX)

- [ ] Transformar em PWA (Progressive Web App): Fazer com que o site possa ser "Instalado" como um aplicativo nativo no celular do funcionário (com ícone na tela inicial).

- [ ] Notificações Push: O gestor recebe um alerta se alguém fizer muita hora extra, e o colaborador recebe um lembrete no celular se esquecer de bater o ponto na saída.