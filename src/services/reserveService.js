import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const reserveService = {
  create(data) {
    return prisma.reserva.create({ data });
  },

  findAll() {
    return prisma.reserva.findMany();
  },

  findById(id) {
    return prisma.reserva.findUnique({
      where: { id: Number(id) },
    });
  },

  update(id, data) {
    return prisma.reserva.update({
      where: { id: Number(id) },
      data,
    });
  },

  remove(id) {
    return prisma.reserva.delete({
      where: { id: Number(id) },
    });
  },
};
