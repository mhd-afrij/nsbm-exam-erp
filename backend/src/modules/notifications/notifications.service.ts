import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ListNotificationsQuery } from './notifications.schemas';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string, query: ListNotificationsQuery) {
    const { page, pageSize, unreadOnly, channel } = query;
    const where: Record<string, unknown> = { userId };

    if (unreadOnly) {
      where.readAt = null;
    }
    if (channel) {
      where.channel = channel;
    }

    const [data, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    ]);

    return { data, total, unreadCount, page, pageSize };
  }

  async markAsRead(userId: string, id: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException(`Notification ${id} not found`);
    }

    if (existing.readAt) {
      return existing;
    }

    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });

    return { updatedCount: result.count };
  }

  async listDeliveryLogs(query: {
    page: number;
    pageSize: number;
    status?: string;
    channel?: string;
  }) {
    const { page, pageSize, status, channel } = query;
    const where: Record<string, unknown> = {};
    if (status) {
      where.status = status;
    }
    if (channel) {
      where.channel = channel;
    }

    const [rows, total] = await Promise.all([
      this.prisma.notificationQueue.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.notificationQueue.count({ where }),
    ]);

    const data = rows.map((row) => ({
      id: row.id,
      status: row.status,
      channel: row.channel,
      recipient: row.recipient,
      attempts: row.attempts,
      sentAt: row.sentAt,
      errorMessage: row.lastError ?? null,
      createdAt: row.createdAt,
    }));

    return { data, total, page, pageSize };
  }
}
