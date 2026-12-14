# Regras de reserva

As regras abaixo são aplicadas na criação e na edição de reservas. As datas e
horários são interpretados no fuso `America/Sao_Paulo`.

- A duração deve ser um inteiro entre 30 e 120 minutos; não precisa ser múltipla
  de um intervalo fixo.
- A quantidade de participantes mantém a validação positiva existente. Não há
  um teto global definido.
- Reservas só podem ocorrer de segunda a sexta-feira, entre 07:00 e 22:00. O
  horário inicial deve ser igual ou posterior a 07:00 e o término deve ser
  igual ou anterior a 22:00.
- O início precisa ser posterior ou igual ao momento atual.
- A data pode estar no máximo 30 dias corridos à frente da data civil atual.
- Reservas ativas da mesma quadra e data não podem se sobrepor. Intervalos
  encostados são permitidos; reservas canceladas não bloqueiam o horário.
- A verificação de conflito e a gravação são executadas em transação
  Serializable. Conflitos de serialização são respondidos como HTTP 409.
- Não é permitido editar uma reserva cancelada ou cujo início já passou.

## Sugestão para avaliação do grupo

Avaliar futuramente uma regra ou tabela que defina um máximo de participantes
por quadra. Não há limite por quadra implementado atualmente.
