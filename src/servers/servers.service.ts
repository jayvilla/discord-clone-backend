import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ChannelType } from '@prisma/client';

@Injectable()
export class ServersService {
  constructor(private prisma: PrismaService) {}

  /**
   * Fetch all servers, including owner, channels, and members
   */
  async findAll() {
    return this.prisma.server.findMany({
      include: {
        owner: true,
        channels: {
          select: {
            id: true,
            name: true,
            type: true,
            createdAt: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * Fetch a single server by ID — with validation
   */
  async findOne(id: string) {
    if (!id) {
      console.error('❌ findOne called without ID');
      throw new HttpException('Missing server ID', HttpStatus.BAD_REQUEST);
    }

    const server = await this.prisma.server.findUnique({
      where: { id },
      include: {
        owner: {
          select: { id: true, username: true, email: true },
        },
        channels: {
          select: { id: true, name: true, type: true, createdAt: true },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatarUrl: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!server) {
      console.error(`❌ Server not found for ID: ${id}`);
      throw new HttpException('Server not found', HttpStatus.NOT_FOUND);
    }

    return server;
  }

  /**
   * Creates a new server
   */
  async create(data: { name: string; ownerId: string; iconUrl?: string }) {
    const server = await this.prisma.server.create({
      data: {
        name: data.name,
        iconUrl: data.iconUrl,
        ownerId: data.ownerId,
        members: {
          create: {
            userId: data.ownerId,
            role: 'OWNER',
          },
        },
        channels: {
          create: [
            { name: 'general', type: ChannelType.TEXT },
            { name: 'Voice Lounge', type: ChannelType.VOICE },
          ],
        },
      },
      include: {
        owner: {
          select: { id: true, username: true, email: true },
        },
        members: {
          include: { user: { select: { id: true, username: true } } },
        },
        channels: {
          select: { id: true, name: true, type: true, createdAt: true },
        },
      },
    });

    return server;
  }

  async delete(id: string) {
    return this.prisma.server.delete({ where: { id } });
  }
}
