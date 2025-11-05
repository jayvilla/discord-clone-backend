import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
  HttpCode,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { MessagesService } from './messages.service';
import { MessageGateway } from './messages.gateway';
import { CreateMessageDto } from './dto/create-message.dto';
import { Namespace, Server, Socket } from 'socket.io';

@ApiTags('Messages')
@Controller('channels/:channelId/messages')
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly gateway: MessageGateway,
  ) {}

  /**
   * 🔹 GET /channels/:channelId/messages
   * Returns paginated messages for a channel
   */
  @Get()
  @ApiResponse({
    status: 200,
    description: 'Get messages (supports pagination)',
  })
  async getAll(
    @Param('channelId') channelId: string,
    @Query('cursor') cursor?: string,
  ) {
    try {
      if (!channelId) throw new BadRequestException('Channel ID is required');

      const messages = await this.messagesService.findAll(channelId, cursor);
      if (!messages) throw new NotFoundException('Channel not found');

      return messages;
    } catch (err) {
      console.error('❌ Error fetching messages:', err);

      if (
        err instanceof BadRequestException ||
        err instanceof NotFoundException
      )
        throw err;

      throw new InternalServerErrorException('Failed to fetch messages');
    }
  }

  /**
   * 🔹 POST /channels/:channelId/messages
   * Creates a message, persists it, and broadcasts via WebSocket
   */
  @Post()
  @HttpCode(201)
  @ApiResponse({
    status: 201,
    description: 'Create a new message in a channel.',
  })
  async create(
    @Param('channelId') channelId: string,
    @Body() dto: CreateMessageDto,
  ) {
    try {
      if (!dto.userId || !dto.content)
        throw new BadRequestException('Missing message fields');

      // 📨 Persist message in DB (include optional socketId)
      const message = await this.messagesService.create({
        ...dto,
        channelId,
        socketId: dto.socketId,
      });

      // 🛰️ Locate sender socket if available (for broadcast exclusion)
      const ioServer = this.gateway?.server;
      let senderSocket: Socket | undefined;

      if (ioServer && dto.socketId) {
        // ✅ Safe two-step cast (Server → unknown → Namespace)
        const namespace = ioServer as unknown as Namespace;
        const socketsMap = namespace.sockets as Map<string, Socket>;

        if (socketsMap.has(dto.socketId)) {
          senderSocket = socketsMap.get(dto.socketId);
        }
      }

      this.gateway.handleNewMessage(
        { ...message, socketId: dto.socketId },
        senderSocket,
      );

      // ✅ Return standardized payload (matches WebSocket broadcast)
      return message;
    } catch (err) {
      console.error('❌ Error creating message:', err);

      if (err instanceof BadRequestException) throw err;
      if (err instanceof NotFoundException) throw err;

      throw new InternalServerErrorException('Failed to create message');
    }
  }
}
