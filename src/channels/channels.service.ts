import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ChannelType } from '@prisma/client'; // ✅ import the enum

@Injectable()
export class ChannelsService {
  constructor(private prisma: PrismaService) {}

  // ─────────────────────────────
  // Get all channels for a server
  // ─────────────────────────────
  async findAll(serverId: string) {
    return this.prisma.channel.findMany({
      where: { serverId },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ─────────────────────────────
  // Get a single channel by ID
  // ─────────────────────────────
  async findById(id: string) {
    const channel = await this.prisma.channel.findUnique({
      where: { id },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    return channel;
  }

  // ─────────────────────────────
  // Create a new channel
  // ─────────────────────────────
  async create(data: { name: string; serverId: string; type?: string }) {
    // ✅ Validate & convert string → Prisma enum
    let channelType: ChannelType;
    switch ((data.type || 'TEXT').toUpperCase()) {
      case 'VOICE':
        channelType = ChannelType.VOICE;
        break;
      case 'ANNOUNCEMENT':
        channelType = ChannelType.ANNOUNCEMENT;
        break;
      default:
        channelType = ChannelType.TEXT;
        break;
    }

    return this.prisma.channel.create({
      data: {
        name: data.name,
        serverId: data.serverId,
        type: channelType, // ✅ Enum-safe assignment
      },
    });
  }
}
