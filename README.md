# ReservaQuadras
Uma API direcionada a permitir a reserva e visualização de reservas de quadras, inicialmente direcionado às quadras do IFNMG Campus Salinas. Projeto criado para o desenvolvimento do trabalho final da disciplina de WEB II, do curso Bacharelado em Sistemas de Informação.

## Autores
- Alan Lucas de Souza
- Alisson Ricady Morais Guimarães
- Davi Gomes Mendes
- Estevão Castilho Soares Aquino
- Gustavo Rodrigues Moreira
- Jacson Francisco Viana Santos
- Walisson Fernandes Dias

# Coleção Bruno — ReservaQuadras API

## Configuração

1. Abra a pasta `bruno` no Bruno.
2. Selecione o ambiente `Local` e confirme `baseUrl`.
3. Atualize `adminEmail` e `adminPassword` com as credenciais de um administrador cadastrado.
4. Execute `Login administrador`. O token será guardado em `adminToken` para as rotas administrativas.

## Fluxo sugerido

1. Execute `Registrar aluno` para criar um aluno de teste. A coleção gera e guarda o e-mail e a senha em variáveis locais.
2. Execute `Login aluno` para guardar `studentToken`.
3. Com o token de administrador, crie uma quadra em `Criar quadra`; o ID fica em `courtId`.
4. Crie uma reserva com `Criar reserva`; a data é gerada para o próximo dia útil e o ID fica em `reservationId`.
5. Execute as operações de consulta, atualização e cancelamento conforme necessário.

Os IDs retornados pelas operações de criação são guardados automaticamente para uso nas demais requisições. Para testar com registros existentes, informe os IDs correspondentes nas variáveis locais do Bruno.

## Observações

- As rotas de administradores, gerenciamento de alunos e gerenciamento de quadras exigem um token de administrador.
- Consultas de quadras exigem autenticação. Reservas próprias e criação/cancelamento de reserva usam o token de aluno; listagem geral e atualização de reservas exigem administrador.
- A API não remove reservas fisicamente: `Cancelar reserva` usa `PATCH /reservas/:id/cancelar`.
- Um aluno com reservas associadas e uma quadra com reservas vinculadas não podem ser excluídos. Use registros sem vínculos para testar essas exclusões.
- `Excluir administrador` usa `newAdminId`, preenchido por `Criar administrador`, e não deve apontar para a conta autenticada.
