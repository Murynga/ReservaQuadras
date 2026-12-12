import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const courtService = {
  create(data) {
    return prisma.quadra.create({ data });
  },

  findAll() {
    return prisma.quadra.findMany();
  },

  findById(id) {
    return prisma.quadra.findUnique({
      where: { id: Number(id) },
    });
  },

  update(id, data) {
    return prisma.quadra.update({
      where: { id: Number(id) },
      data,
    });
  },

  remove(id) {
    return prisma.quadra.delete({
      where: { id: Number(id) },
    });
  },
};
