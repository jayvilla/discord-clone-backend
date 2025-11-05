import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  /**
   * 📨 Fetch messages for a channel (supports cursor-based pagination)
   */
  async findAll(channelId: string, cursor?: string) {
    if (!channelId) throw new BadRequestException('Channel ID is required');

    const take = 30;

    // ✅ Ensure channel exists (prevents invalid foreign key errors)
    const channelExists = await this.prisma.channel.findUnique({
      where: { id: channelId },
      select: { id: true },
    });
    if (!channelExists) throw new NotFoundException('Channel not found');

    // ✅ Fetch messages (newest first)
    const messages = await this.prisma.message.findMany({
      where: { channelId },
      include: {
        user: {
          select: { id: true, username: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });

    const nextCursor =
      messages.length === take ? messages[messages.length - 1].id : null;

    return {
      items: messages.map((m) => this.formatMessage(m)),
      nextCursor,
    };
  }

  /**
   * 💬 Create and persist a new message (used by REST & WebSocket)
   */
  async create(data: CreateMessageDto & { socketId?: string }) {
    const { content, userId, channelId, socketId } = data;

    if (!content || !userId || !channelId) {
      throw new BadRequestException('Missing required fields');
    }

    // ✅ Ensure channel & user exist
    const [channel, user] = await Promise.all([
      this.prisma.channel.findUnique({ where: { id: channelId } }),
      this.prisma.user.findUnique({ where: { id: userId } }),
    ]);

    if (!channel) throw new NotFoundException('Channel not found');
    if (!user) throw new NotFoundException('User not found');

    // ✅ Create message and include author info
    const message = await this.prisma.message.create({
      data: {
        content,
        userId,
        channelId,
        socketId: socketId || null,
      },
      include: {
        user: {
          select: { id: true, username: true, email: true },
        },
      },
    });

    // ✅ Return formatted payload (matches what frontend expects)
    return this.formatMessage({
      ...message,
      channelId,
      socketId: socketId || null,
    });
  }

  /**
   * 🧩 Consistent message payload shape for frontend (REST + WS)
   */
  private formatMessage(message: any) {
    return {
      id: message.id,
      content: message.content,
      channelId: message.channelId,
      socketId: message.socketId || null,
      createdAt: message.createdAt,
      user: {
        id: message.user?.id,
        username: message.user?.username,
        email: message.user?.email,
      },
    };
  }
}
