# 🏎️ Forza Tuning - Simulador de Setups

O **Forza Tuning** é uma ferramenta avançada de telemetria e auxílio à tunagem para o *Forza Horizon 6*. O projeto foca em transformar dados complexos de suspensão, aerodinâmica e motor em métricas claras para otimização de performance na pista.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

## 🚀 Funcionalidades Principais

- **Dashboard de 25+ Métricas:** Integra dados técnicos como relação peso/potência, rigidez de rolagem, força G, e eficiência de tração.
- **Painel de Diagnóstico Visual:** Barras de progresso e medidores de tendência (Sub/Sobreesterço) em tempo real.
- **Persistência de Dados:** Integração com SQLite para salvar e carregar seus Setups favoritos.
- **Configurações Dinâmicas:** Ajuste os limites de calibração do seu simulador e salve-os diretamente no banco de dados.
- **UI Responsiva:** Design otimizado para desktop e mobile, com animações fluidas e feedback visual instantâneo.

## 📂 Estrutura do Projeto

```text
├── api/                  # Funções serverless para Vercel
├── database/             # Armazenamento do SQLite
├── public/               # Front-end (UI, JS, CSS)
│   ├── js/               # Lógica de motor e interface
├── src/                  # Back-end (Routes & Controllers)
└── vercel.json           # Configuração de deploy

```

## 🛠️ Tecnologias Utilizadas

* **Back-end:** Node.js com Express.
* **Banco de Dados:** SQLite (via `better-sqlite3`).
* **Front-end:** HTML5, Tailwind CSS, JavaScript Puro (ES6+).
* **Deploy:** Vercel.

## 📦 Instalação e Execução

1. Clone o repositório:
```bash
git clone [seu-link-aqui]

```


2. Instale as dependências:
```bash
npm install

```


3. Inicie o servidor localmente:
```bash
node server.js

```


4. Acesse em `http://localhost:3000`

---

### Dica de Mestre (Deploy):
Como o `better-sqlite3` é excelente para desenvolvimento local, mas complexo para nuvem serverless (devido à natureza volátil do armazenamento), se você quiser que esse site funcione na Vercel com o banco de dados salvando de verdade, recomendo fortemente dar uma olhada no **[Turso](https://turso.tech/)**. 

É um banco de dados SQLite que você pode plugar no seu projeto atual substituindo apenas a linha de conexão do banco de dados no `setupController.js`. Ele é feito exatamente para rodar na "borda" (Edge) e funciona perfeitamente com projetos como o seu.