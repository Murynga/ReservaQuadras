# ReservaQuadras

[![CI](https://github.com/Murynga/ReservaQuadras/actions/workflows/ci.yml/badge.svg)](https://github.com/Murynga/ReservaQuadras/actions/workflows/ci.yml)
[![Versão](https://img.shields.io/badge/vers%C3%A3o-1.0.0-informational)](./package.json)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](./LICENSE)
[![JavaScript](https://img.shields.io/badge/linguagem-JavaScript-f1e05a?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

## Descrição

ReservaQuadras é uma API REST para administrar quadras esportivas e reservas, inicialmente direcionada ao IFNMG Campus Salinas. Ela centraliza o cadastro de usuários, a consulta de disponibilidade e a gestão de reservas em um serviço com autenticação.

Alunos podem consultar quadras, verificar horários e criar, consultar ou cancelar as próprias reservas. Administradores podem gerenciar alunos, administradores, quadras e reservas. A API valida conflitos de horário e regras de funcionamento antes de registrar uma reserva.

O projeto foi desenvolvido como trabalho final da disciplina de WEB II do curso de Bacharelado em Sistemas de Informação. O repositório contém a API, testes automatizados e uma coleção Bruno para exercitar os endpoints.

## Sumário

- [Funcionalidades](#funcionalidades)
- [Demonstração](#demonstração)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e configuração](#instalação-e-configuração)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Como executar](#como-executar)
- [Uso](#uso)
- [Documentação da API](#documentação-da-api)
- [Banco de dados](#banco-de-dados)
- [Testes](#testes)
- [Deploy e CI](#deploy-e-ci)
- [Boas práticas e padrões](#boas-práticas-e-padrões)
- [Roadmap](#roadmap)
- [Contribuindo](#contribuindo)
- [Problemas comuns](#problemas-comuns)
- [Licença](#licença)
- [Autores e contato](#autores-e-contato)
- [Pontos que precisam de confirmação](#pontos-que-precisam-de-confirmação)

## Funcionalidades

- Cadastro público de alunos e autenticação por e-mail institucional e senha.
- Autorização por papéis: `ADMIN` e `ALUNO`.
- Consulta e gerenciamento de alunos e administradores.
- Cadastro, consulta, atualização e remoção de quadras.
- Upload de fotos de quadras para o Uploadcare.
- Consulta dos horários de uma quadra em uma data.
- Criação, consulta, atualização administrativa e cancelamento de reservas.
- Verificação de sobreposição de reservas e regras de data, horário e duração.
- Proteção de rotas com JWT, validação de entrada com Zod e cabeçalhos de segurança com Helmet.
- Coleção Bruno com exemplos de chamadas à API em `bruno/`.

## Demonstração

O repositório não contém capturas de tela ou GIFs da aplicação. Como este projeto é uma API, recomenda-se capturar:

- uma sequência de login e consulta autenticada no Bruno;
- a consulta de horários de uma quadra;
- a criação e o cancelamento de uma reserva;
- a execução da suíte de testes no terminal.

## Tecnologias

As versões abaixo refletem os requisitos declarados nos arquivos do projeto. Dependências npm usam faixas de versão; `package-lock.json` fixa as versões instaladas.

| Tecnologia | Versão declarada | Finalidade |
|---|---:|---|
| JavaScript (ES Modules) | — | Linguagem da API e dos testes |
| Node.js | `>=20` | Runtime; o CI testa Node.js 22 e 24 |
| Express | `^5.1.0` | Servidor HTTP e roteamento |
| Prisma ORM / Prisma Client | `^6.0.0` | Acesso ao banco e migrações |
| PostgreSQL | 16 no CI | Banco relacional |
| Zod | `^3.23.8` | Validação de parâmetros, query strings e corpos |
| JSON Web Token | `^9.0.2` | Autenticação e autorização |
| bcryptjs | `^3.0.2` | Hash e comparação de senhas |
| Helmet | `^8.0.0` | Cabeçalhos HTTP de segurança |
| CORS | `^2.8.5` | Política de acesso por origem |
| Multer | `^2.0.0` | Recebimento de arquivos |
| Uploadcare Upload Client | `^6.25.1` | Armazenamento de fotos de quadras |
| Vitest | `^3.2.7` | Testes e cobertura |
| Supertest | `^7.0.0` | Testes HTTP da aplicação |
| ESLint | `^10.17.0` | Análise estática |
| TypeScript | `^7.0.2` | Verificação estática de JavaScript com `checkJs` |
| swagger-ui-express | `^5.0.1` e yaml `2.9.1` | Dependências presentes; a interface Swagger ainda não está integrada |
| Bruno | — | Execução manual de requisições da coleção `bruno/` |

## Arquitetura

A aplicação segue uma separação em camadas inspirada em MVC: as rotas conectam middlewares e controllers; controllers encaminham as operações às services; services acessam o Prisma. O acesso ao banco fica concentrado nas services. Schemas Zod validam as entradas, e um middleware global formata os erros.

```mermaid
flowchart LR
    Cliente --> Rotas
    Rotas --> Middlewares
    Middlewares --> Controllers
    Controllers --> Services
    Services --> Prisma
    Prisma --> PostgreSQL
    Services --> Uploadcare
```

O fluxo HTTP principal é:

1. `src/server.js` carrega as variáveis de ambiente e inicia o servidor.
2. `src/app.js` configura Helmet, CORS, JSON, rotas, resposta 404 e tratamento global de erros.
3. As rotas aplicam autenticação, autorização por papel e validação quando necessário.
4. Controllers chamam services e montam as respostas JSON.
5. Services aplicam as regras de negócio e usam Prisma para persistência. O serviço de upload envia fotos ao Uploadcare.

As respostas de sucesso seguem `{ "success": true, "data": ... }`, com `message` ou `total` quando aplicável. O login retorna `{ "success": true, "token": "...", "user": ... }`. Erros seguem `{ "success": false, "message": "...", "details": ... }` quando há detalhes de validação.

## Estrutura de pastas

```text
.
├── .github/workflows/ci.yml  # Integração contínua no GitHub Actions
├── bruno/                    # Coleção Bruno e ambiente local
├── prisma/
│   ├── migrations/           # Migrações versionadas
│   └── schema.prisma         # Modelos, enums e configuração do Prisma
├── scripts/
│   ├── check-js.js           # Verifica sintaxe dos arquivos JavaScript
│   └── migrate-test.js       # Executa migrações usando URLs do banco de teste
├── src/
│   ├── config/               # CORS, JWT, senha, upload e regras de reserva
│   ├── controllers/          # Adaptadores HTTP e montagem de respostas
│   ├── errors/               # Classes de erro da aplicação
│   ├── middlewares/          # Autenticação, autorização, validação e upload
│   ├── routes/               # Rotas REST e composição do roteador
│   ├── schemas/              # Schemas Zod
│   ├── services/             # Regras de negócio e acesso ao Prisma
│   ├── types/                # Declarações TypeScript usadas na verificação de tipos
│   ├── utils/                # Funções utilitárias, como datas e horários
│   ├── app.js                # Configuração da aplicação Express
│   ├── prisma.js             # Instância do Prisma Client
│   └── server.js             # Inicialização e encerramento do servidor
├── tests/                    # Testes Vitest e helpers
├── .env.example              # Modelo de variáveis da aplicação
├── .env.test.example         # Modelo de variáveis exclusivas de teste
├── eslint.config.js          # Configuração do ESLint
├── package.json              # Dependências e scripts npm
├── package-lock.json         # Versões resolvidas das dependências
├── tsconfig.json             # Verificação estática de JavaScript
└── vitest.config.js          # Configuração do Vitest e cobertura
```

## Pré-requisitos

- Node.js 20 ou superior e npm.
- PostgreSQL acessível pela aplicação, com um banco criado.
- Uma URL de conexão pooled e uma URL de conexão direta quando o provedor as separar, conforme a configuração do Prisma.
- Para enviar fotos de quadras, uma chave pública do Uploadcare.
- Para executar os testes, um banco exclusivo para testes, separado de desenvolvimento e produção.

O CI usa PostgreSQL 16 em um serviço temporário. A configuração de desenvolvimento pode usar PostgreSQL local ou um provedor compatível, como Neon.

## Instalação e configuração

1. Clone o repositório e instale as dependências:

   ```bash
   git clone https://github.com/Murynga/ReservaQuadras.git
   cd ReservaQuadras
   npm ci
   ```

2. Crie o arquivo local de ambiente:

   ```bash
   cp .env.example .env
   ```

3. Edite `.env` com as URLs do seu banco. Exemplo de formato para PostgreSQL local:

   ```dotenv
   DATABASE_URL="postgresql://usuario:senha@localhost:5432/reservaquadras?schema=public"
   DIRECT_URL="postgresql://usuario:senha@localhost:5432/reservaquadras?schema=public"
   JWT_SECRET="substitua-por-um-segredo-aleatorio-longo"
   JWT_EXPIRES_IN="15m"
   BCRYPT_SALT_ROUNDS="10"
   CORS_ORIGINS="http://localhost:5173"
   PORT="3000"
   UPLOADCARE_PUBLIC_KEY=""
   ```

   Não use o segredo de exemplo em produção e não versione arquivos `.env`.

4. Gere o Prisma Client e aplique as migrações:

   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```

   `prisma:migrate` executa `prisma migrate dev` para desenvolvimento. Para aplicar migrações já existentes em um ambiente de execução, use `npm run prisma:deploy`.

Não há seed, script ou endpoint público para criar o primeiro ADMIN. O cadastro público em `POST /auth/register` cria apenas usuários com papel `ALUNO`, e as rotas administrativas — inclusive `POST /usuarios/admins` — exigem autenticação e papel `ADMIN`. Portanto, uma instalação nova precisa de um procedimento de bootstrap controlado antes de poder usar essas rotas. Esse procedimento ainda não está implementado nem documentado no projeto; não altere diretamente a role de um usuário de produção sem um processo seguro e auditável.

## Variáveis de ambiente

| Nome | Descrição | Obrigatória | Exemplo / comportamento |
|---|---|---|---|
| `DATABASE_URL` | URL usada pelo Prisma Client para conectar ao banco da aplicação | Sim | `postgresql://usuario:senha@localhost:5432/reservaquadras?schema=public` |
| `DIRECT_URL` | URL direta usada pelo Prisma para migrações | Sim | Em banco local pode ser igual à `DATABASE_URL`; em provedores com pooler, use a conexão direta |
| `JWT_SECRET` | Segredo usado para assinar e verificar tokens | Para autenticação | Gere um valor aleatório forte; não reutilize o exemplo |
| `JWT_EXPIRES_IN` | Validade do token JWT | Não | `15m` por padrão |
| `BCRYPT_SALT_ROUNDS` | Custo do hash de senha | Não | `10` por padrão |
| `CORS_ORIGINS` | Origens permitidas, separadas por vírgula | Não | `http://localhost:5173`; sem origem configurada, não há origem externa permitida |
| `PORT` | Porta HTTP | Não | `3000` por padrão |
| `UPLOADCARE_PUBLIC_KEY` | Chave pública necessária para enviar fotos ao Uploadcare | Apenas para upload de fotos | Vazio desabilita o envio com erro explícito |
| `TEST_DATABASE_URL` | URL de banco isolado carregada pelo Vitest | Sim para a suíte geral | Configure em `.env.test`; nunca use a URL de produção |
| `TEST_DIRECT_URL` | URL direta do banco de teste usada pelo script de migração | Sim para `prisma:deploy:test` | Configure em `.env.test` |

`prisma/schema.prisma` lê `DATABASE_URL` e `DIRECT_URL`. O Vitest carrega `.env.test` e mapeia `TEST_DATABASE_URL` para `DATABASE_URL`. O script de migração de testes também exige `TEST_DIRECT_URL`.

## Como executar

### Desenvolvimento

Com `.env` configurado e as migrações aplicadas:

```bash
npm run dev
```

O servidor usa a porta definida em `PORT` ou, se não estiver definida, a porta `3000`.

### Produção

Gere o cliente, aplique as migrações e inicie com Node.js:

```bash
npm run prisma:generate
npm run prisma:deploy
npm start
```

O processo escuta a porta fornecida pelo ambiente e trata os sinais `SIGINT` e `SIGTERM` para fechar o servidor e desconectar o Prisma.

### Docker

O repositório não contém `Dockerfile` nem configuração Docker Compose. A execução em Docker ainda precisa ser configurada.

## Uso

### Cadastrar um aluno

O cadastro público cria um aluno. A senha precisa ter ao menos oito caracteres.

```bash
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{
    "nome": "Ana Exemplo",
    "emailInstitucional": "ana@example.edu",
    "senha": "senha-de-exemplo",
    "curso": "Sistemas de Informação",
    "numMatricula": "20260001"
  }'
```

### Fazer login

```bash
curl -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{
    "emailInstitucional": "ana@example.edu",
    "senha": "senha-de-exemplo"
  }'
```

A resposta contém `token` e os campos públicos do usuário (`id`, `nome`, `emailInstitucional` e `role`). Ela não inclui a senha nem seu hash. Envie o token como `Bearer` nas rotas autenticadas:

```bash
curl http://localhost:3000/quadras \
  -H 'Authorization: Bearer SEU_TOKEN'
```

### Consultar horários

`data` deve usar o formato `AAAA-MM-DD`.

```bash
curl 'http://localhost:3000/quadras/1/horarios?data=2026-12-18' \
  -H 'Authorization: Bearer SEU_TOKEN'
```

### Criar uma reserva

O usuário autenticado precisa ter papel `ALUNO`. O identificador do aluno é obtido a partir do token.

```bash
curl -X POST http://localhost:3000/reservas \
  -H 'Authorization: Bearer SEU_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "idQuadra": 1,
    "data": "2026-12-18",
    "hora": "10:00",
    "duracao": 60,
    "qtdParticipantes": 8,
    "descricao": "Treino"
  }'
```

Para chamadas adicionais e variáveis de ambiente do Bruno, consulte [bruno/README.md](./bruno/README.md).

## Documentação da API

A API usa o prefixo de rota indicado na tabela. Todas as rotas, exceto `GET /health`, `POST /auth/register` e `POST /auth/login`, exigem token JWT. As permissões por papel são aplicadas conforme indicado.

| Método | Endpoint | Acesso | Descrição |
|---|---|---|---|
| `GET` | `/health` | Público | Verifica se o processo HTTP responde; não verifica a conexão com o banco |
| `POST` | `/auth/register` | Público | Cadastra um aluno |
| `POST` | `/auth/login` | Público | Autentica e retorna JWT |
| `GET` | `/auth/me` | ADMIN ou ALUNO | Retorna os dados do usuário autenticado |
| `GET` | `/usuarios` | ADMIN | Lista usuários |
| `GET` | `/usuarios/:id` | ADMIN | Consulta um usuário |
| `POST` | `/usuarios/admins` | ADMIN | Cria um administrador |
| `PUT` | `/usuarios/:id` | ADMIN | Atualiza um administrador |
| `DELETE` | `/usuarios/:id` | ADMIN | Remove um administrador |
| `GET` | `/alunos` | ADMIN | Lista alunos |
| `GET` | `/alunos/:id` | ADMIN | Consulta um aluno |
| `POST` | `/alunos` | ADMIN | Cadastra um aluno administrativamente |
| `PUT` | `/alunos/:id` | ADMIN | Atualiza um aluno |
| `DELETE` | `/alunos/:id` | ADMIN | Remove um aluno |
| `GET` | `/quadras` | ADMIN ou ALUNO | Lista quadras |
| `GET` | `/quadras/:id` | ADMIN ou ALUNO | Consulta uma quadra |
| `GET` | `/quadras/:id/horarios?data=AAAA-MM-DD` | ADMIN ou ALUNO | Consulta horários para uma data |
| `POST` | `/quadras` | ADMIN | Cria uma quadra; aceita foto no campo `foto` |
| `PUT` | `/quadras/:id` | ADMIN | Atualiza dados e, opcionalmente, foto |
| `DELETE` | `/quadras/:id` | ADMIN | Remove uma quadra sem reservas vinculadas |
| `POST` | `/reservas` | ALUNO | Cria uma reserva para o aluno autenticado |
| `GET` | `/reservas/minhas` | ALUNO | Lista as próprias reservas |
| `GET` | `/reservas` | ADMIN | Lista todas as reservas |
| `GET` | `/reservas/:id` | Dono da reserva ou ADMIN | Consulta uma reserva |
| `PUT` | `/reservas/:id` | ADMIN | Atualiza uma reserva |
| `PATCH` | `/reservas/:id/cancelar` | Dono da reserva ou ADMIN | Cancela uma reserva sem apagar o histórico |

### Campos e regras importantes

- Cadastro/login usam `emailInstitucional`; senhas novas precisam ter ao menos oito caracteres.
- Reservas recebem `idQuadra`, `data` (`AAAA-MM-DD`), `hora` (`HH:mm`), `duracao`, `qtdParticipantes` e, opcionalmente, `descricao`.
- Reservas são permitidas de segunda a sexta-feira, entre 07:00 e 22:00, com duração de 30 a 120 minutos e antecedência máxima de 30 dias.
- Reservas ativas da mesma quadra não podem ter horários sobrepostos.
- Fotos de quadra usam o campo multipart `foto`; são aceitos JPEG, PNG e WebP, com limite de 4 MiB.
- As respostas de erro usam códigos HTTP e o formato `{ "success": false, "message": "..." }`. Conflitos de unicidade e de horário retornam conflito; erros de validação retornam solicitação inválida.

Não há especificação OpenAPI integrada nem interface Swagger configurada no Express neste momento. As dependências Swagger/YAML estão no projeto, mas a rota de documentação ainda precisa ser implementada.

## Banco de dados

O projeto usa PostgreSQL e Prisma. Os modelos e enums estão em `prisma/schema.prisma`; as migrações versionadas ficam em `prisma/migrations/`.

| Entidade | Responsabilidade e relações |
|---|---|
| `Usuario` | Dados comuns, e-mail único, hash de senha, papel `ADMIN` ou `ALUNO` e data de criação |
| `Aluno` | Especialização de `Usuario`, com curso e matrícula única |
| `Admin` | Especialização de `Usuario` para representar administradores |
| `Quadra` | Nome, local, descrição, URL da foto e status |
| `Reserva` | Aluno, quadra, data, horário, duração, participantes, status e descrição opcional |

Os status de quadra são `DISPONIVEL`, `INDISPONIVEL` e `MANUTENCAO`. Os status de reserva são `ATIVA` e `CANCELADA`. O cancelamento preserva o registro. O schema define índices para consultas de reservas por quadra/data e por aluno, além de restrições únicas para e-mail institucional e matrícula.

Não foi encontrado seed automatizado. O projeto também não implementa bootstrap para o primeiro ADMIN: a rota que cria administradores já exige papel ADMIN. As migrações disponíveis podem ser aplicadas em desenvolvimento ou deploy com os comandos descritos em [Instalação e configuração](#instalação-e-configuração) e [Como executar](#como-executar).

## Testes

A suíte usa Vitest e Supertest. Os testes acessam um banco exclusivo: configure `.env.test` antes de executá-los. O setup não carrega `.env` de desenvolvimento.

```bash
cp .env.test.example .env.test
```

Configure `TEST_DATABASE_URL` e `TEST_DIRECT_URL` nesse arquivo para apontar a um banco isolado. O exemplo do repositório usa um provedor PostgreSQL; nunca aponte os testes para produção.

```bash
npm run prisma:deploy:test
npm test
```

Comandos adicionais:

```bash
npm run test:watch
npm run test:middlewares
npm run test:coverage
```

O relatório de cobertura usa os formatos texto e HTML, cobrindo `src/**/*.js` e excluindo `src/server.js`. Por decisão do projeto, a cobertura permanece local, sem limite mínimo e sem publicação no CI.

As suites existentes cobrem autenticação, autorização, usuários, alunos, quadras, reservas, regras de reserva, concorrência, upload, middlewares, segurança e verificações de deploy/CI. A cobertura percentual atual não é publicada pelo workflow.

## Deploy e CI

O workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) é executado em pull requests direcionados à `main` e em pushes para `main`. Ele testa Node.js 22 e 24 com PostgreSQL 16 temporário, instala dependências com `npm ci`, gera o Prisma Client, aplica migrações e executa ESLint, verificação de sintaxe, TypeScript e a suíte Vitest.

O provedor de deploy informado para o projeto é a Vercel. O script `vercel-build` executa `npm run prisma:generate` para gerar o Prisma Client durante o build. Ainda não há `vercel.json`, configuração completa do deploy nem URL pública documentada; o CI também não publica a aplicação. Antes do primeiro deploy:

1. Defina e versione a configuração de build e execução compatível com Vercel para esta API Express.
2. Configure no projeto Vercel as variáveis de produção, incluindo `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `BCRYPT_SALT_ROUNDS`, `CORS_ORIGINS` e, se necessário, `UPLOADCARE_PUBLIC_KEY`.
3. Configure a aplicação para gerar o Prisma Client e aplicar as migrações existentes em um passo apropriado de build/deploy. Não execute migrações de produção sem revisar o procedimento e o banco de destino.
4. Defina como provisionar o primeiro ADMIN; as rotas atuais não permitem esse bootstrap por conta própria.
5. Depois da publicação, registre aqui a URL pública e valide `GET /health`. Essa rota verifica apenas a resposta HTTP, não a conexão ao banco.

Não há `Dockerfile` nem Docker Compose no repositório.

## Boas práticas e padrões

- Mantenha o fluxo existente: routes → middlewares → controllers → services → Prisma.
- Deixe acesso ao banco e regras de negócio nas services; controllers devem coordenar entrada e resposta HTTP.
- Valide entradas com os schemas Zod existentes e use as classes de erro da aplicação.
- Não retorne senhas nem hashes.
- Use nomes e mensagens em português, seguindo o padrão dos arquivos existentes.
- Mantenha `.env` e `.env.test` fora do Git; use apenas bancos exclusivos para testes.
- Rode lint, verificação sintática, TypeScript e testes antes de propor mudanças.
- Não há padrão de commits ou política de branches formalizados em `CONTRIBUTING.md`; recomenda-se usar branches curtas e pull requests para `main`.

## Roadmap

As melhorias abaixo são sugestões baseadas no estado atual do repositório, não funcionalidades já disponíveis:

- Integrar a especificação OpenAPI ao Express e publicar a interface Swagger UI.
- Substituir o teste pendente de Swagger por uma verificação da rota de documentação após a integração.
- Implementar e documentar um procedimento seguro e auditável para criar a primeira conta ADMIN.
- Configurar o deploy na Vercel, registrar a URL pública e automatizar um smoke test pós-deploy.
- Avaliar uma verificação de readiness que inclua a conexão com o banco, separada do health check atual.
- Adicionar Dockerfile e Docker Compose se a execução conteinerizada fizer parte dos requisitos.
- Incluir capturas de tela da coleção Bruno, se forem exigidas pela disciplina.

## Contribuindo

Não há arquivo `CONTRIBUTING.md` nem regras formais de contribuição. Para propor uma mudança:

1. Faça um fork do repositório e crie uma branch a partir de `main`.
2. Implemente a alteração seguindo a arquitetura e as convenções do projeto.
3. Adicione ou atualize testes sem alterar testes existentes apenas para fazê-los passar.
4. Execute lint, verificações e testes.
5. Abra um pull request para `main`, descrevendo a motivação, a alteração e os testes executados.

## Problemas comuns

| Problema | Causa provável | Ação |
|---|---|---|
| Prisma informa que `DATABASE_URL` ou `DIRECT_URL` está ausente | `.env` incompleto ou não carregado | Confira as duas variáveis e use URLs válidas do PostgreSQL |
| Migração não conecta ao banco | URL incorreta, banco indisponível ou URL pooled usada como conexão direta | Confira as URLs; quando o provedor oferecer pooler, use a URL direta em `DIRECT_URL` |
| Vitest interrompe a inicialização por falta de `TEST_DATABASE_URL` | `.env.test` ausente ou sem configuração | Crie `.env.test` a partir do exemplo e configure um banco exclusivo |
| Migrações de teste falham | `TEST_DATABASE_URL` ou `TEST_DIRECT_URL` aponta para banco errado/indisponível | Confirme ambas as URLs e nunca use banco de produção |
| Upload de foto retorna erro de configuração | `UPLOADCARE_PUBLIC_KEY` não definida | Configure a chave pública do projeto Uploadcare |
| Navegador bloqueia uma chamada por CORS | A origem do frontend não está em `CORS_ORIGINS` | Adicione a origem exata, incluindo protocolo e porta, separando múltiplas origens por vírgula |
| Requisição protegida retorna `401` ou `403` | Token ausente/inválido ou papel sem permissão | Faça login novamente e confira o papel exigido para a rota |
| Porta já está em uso | Outro processo está usando `PORT` | Encerre o processo apropriado ou configure outra porta |

## Licença

Este projeto está sob a licença MIT. Consulte [LICENSE](./LICENSE).

## Autores e contato

- Alan Lucas de Souza
- Alisson Ricady Morais Guimarães
- Davi Gomes Mendes
- Estevão Castilho Soares Aquino
- Gustavo Rodrigues Moreira
- Jacson Francisco Viana Santos
- Walisson Fernandes Dias

Repositório: [Murynga/ReservaQuadras](https://github.com/Murynga/ReservaQuadras). Não há um canal de contato individual definido neste projeto.

## Pontos que precisam de confirmação

- Qual procedimento seguro será adotado para provisionar a primeira conta ADMIN?
- Qual será a URL pública da API na Vercel?
