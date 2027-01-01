import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateHallInput,
  ListHallsQuery,
  UpdateHallInput,
} from './halls.schemas';

@Injectable()
export class HallsService {
  constructor(private readonly prisma: PrismaService) {}

  async listHalls(query: ListHallsQuery) {
    const { page, pageSize, search, building } = query;
    const where: Record<string, unknown> = { deletedAt: null };

    if (building) {
      where.building = { equals: building, mode: 'insensitive' };
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { building: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.hall.findMany({
        where,
        orderBy: [{ building: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.hall.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getHall(id: string) {
    const hall = await this.prisma.hall.findFirst({
      where: { id, deletedAt: null },
    });
    if (!hall) {
      throw new NotFoundException(`Hall ${id} not found`);
    }
    return hall;
  }

  async createHall(input: CreateHallInput) {
    const dup = await this.prisma.hall.findFirst({
      where: {
        name: { equals: input.name, mode: 'insensitive' },
        building: { equals: input.building, mode: 'insensitive' },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (dup) {
      throw new ConflictException(
        `Hall "${input.name}" in "${input.building}" already exists`,
      );
    }

    return this.prisma.hall.create({
      data: {
        name: input.name,
        building: input.building,
        capacity: input.capacity,
      },
    });
  }

  async updateHall(id: string, input: UpdateHallInput) {
    const existing = await this.getHall(id);

    const nextName = input.name ?? existing.name;
    const nextBuilding = input.building ?? existing.building;

    if (input.name !== undefined || input.building !== undefined) {
      const dup = await this.prisma.hall.findFirst({
        where: {
          id: { not: id },
          name: { equals: nextName, mode: 'insensitive' },
          building: { equals: nextBuilding, mode: 'insensitive' },
          deletedAt: null,
        },
        select: { id: true },
      });
      if (dup) {
        throw new ConflictException(
          `Hall "${nextName}" in "${nextBuilding}" already exists`,
        );
      }
    }

    return this.prisma.hall.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.building !== undefined ? { building: input.building } : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      },
    });
  }

  async deleteHall(id: string) {
    await this.getHall(id);

    const activeAllocations = await this.prisma.hallAllocation.count({
      where: {
        hallId: id,
        deletedAt: null,
        examSchedule: {
          deletedAt: null,
          status: { notIn: ['cancelled', 'completed'] },
        },
      },
    });
    if (activeAllocations > 0) {
      throw new ConflictException(
        `Cannot delete hall ${id} while it has active exam allocations`,
      );
    }

    return this.prisma.hall.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
