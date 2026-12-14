# ReservaQuadras
API de reserva de quadras do IFNMG Campus Salinas (trabalho final de WEB II).

## Stack
Node.js 20+, Express 5, ES Modules, Prisma 6, Postgres (Neon), JWT, bcryptjs,
multer, zod 3, Vitest, Supertest.

## Arquitetura
- routes -> middlewares -> controllers -> services -> Prisma.
- Controllers só leem req, chamam a service e montam a resposta.
- Acesso ao banco só nas services. A pasta repositories não é usada.
- Erros: lançar as classes de src/errors/AppError.js; o errorHandler responde.

## Contrato de resposta
- Sucesso: { success: true, data, message?, total? }
- Login: { success: true, token, user }
- Erro: { success: false, message, details? }
- Nunca devolver senha nem hash.

## Regras de trabalho
- Código, mensagens e comentários em português; nomes seguem o padrão existente.
- Não alterar prisma/schema.prisma nem migrations sem pedir confirmação.
- Não mudar testes existentes para fazê-los passar. Se um teste parecer errado, explique antes.
- Não ler, imprimir nem commitar .env. Testes usam apenas TEST_DATABASE_URL.
- Antes de editar, liste os arquivos que vai alterar e o plano.
- Ao terminar, informe o que mudou, o comando de verificação e o resultado real.