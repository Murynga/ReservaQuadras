import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const adminService = {
  create(data) {
    return prisma.admin.create({ data });
  },

  findAll() {
    return prisma.admin.findMany();
  },

  findById(usuarioId) {
    return prisma.admin.findUnique({
      where: { usuarioId: Number(usuarioId) },
    });
  },

  update(usuarioId, data) {
    return prisma.admin.update({
      where: { usuarioId: Number(usuarioId) },
      data,
    });
  },

  remove(usuarioId) {
    return prisma.admin.delete({
      where: { usuarioId: Number(usuarioId) },
    });
  },
};
