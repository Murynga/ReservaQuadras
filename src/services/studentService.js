import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const studentService = {
  create(data) {
    return prisma.aluno.create({ data });
  },

  findAll() {
    return prisma.aluno.findMany();
  },

  findById(usuarioId) {
    return prisma.aluno.findUnique({
      where: { usuarioId: Number(usuarioId) },
    });
  },

  update(usuarioId, data) {
    return prisma.aluno.update({
      where: { usuarioId: Number(usuarioId) },
      data,
    });
  },

  remove(usuarioId) {
    return prisma.aluno.delete({
      where: { usuarioId: Number(usuarioId) },
    });
  },
};
