import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';

interface JoinPayload {
  channelId: string;
  userId?: string;
  username?: string;
}

@WebSocketGateway({
  cors: {
    origin: ['http://localhost:3000'], // ✅ Next.js dev host
    credentials: true,
  },
  namespace: '/chat',
})
export class MessageGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(private readonly messagesService: MessagesService) {}

  /** Track which room each client is currently in */
  private clientRooms = new Map<string, string>();

  /** Handle new websocket connection */
  handleConnection(client: Socket) {
    console.log(`💬 Chat client connected: ${client.id}`);
  }

  /** Handle websocket disconnection */
  handleDisconnect(client: Socket) {
    const room = this.clientRooms.get(client.id);
    if (room) {
      client.leave(room);
      this.clientRooms.delete(client.id);
      console.log(`🔌 Client ${client.id} disconnected and left ${room}`);

      // Notify others in that room that user stopped typing / left
      this.server.to(room).emit('user:typing', {
        userId: client.id,
        isTyping: false,
      });
      this.server.to(room).emit('userLeft', { channelId: room });
    }
  }

  /** Client joins a chat channel room */
  @SubscribeMessage('channel:join')
  handleJoinChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: JoinPayload,
  ) {
    const { channelId, username } = data;
    if (!channelId) {
      console.warn(`⚠️ Missing channelId for client ${client.id}`);
      return;
    }

    // leave old room if needed
    const prevRoom = this.clientRooms.get(client.id);
    if (prevRoom && prevRoom !== channelId) {
      client.leave(prevRoom);
      console.log(`↩️ Client ${client.id} left ${prevRoom}`);
    }

    // join new one
    client.join(channelId);
    this.clientRooms.set(client.id, channelId);
    console.log(`✅ ${username || client.id} joined channel ${channelId}`);

    // optionally notify others
    this.server.to(channelId).emit('userJoined', {
      channelId,
      username: username || 'Anonymous',
    });
  }

  /** Client leaves a chat channel */
  @SubscribeMessage('channel:leave')
  handleLeaveChannel(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { channelId: string; username?: string },
  ) {
    const { channelId, username } = data;
    if (!channelId) return;
    client.leave(channelId);
    this.clientRooms.delete(client.id);
    console.log(`🚪 ${username || client.id} left channel ${channelId}`);

    this.server.to(channelId).emit('userLeft', {
      channelId,
      username: username || 'Anonymous',
    });
  }

  /** Real-time message send + persist */
  @SubscribeMessage('message:send')
  async handleMessageSend(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      channelId: string;
      userId: string;
      username?: string;
      content: string;
    },
  ) {
    if (!data.channelId || !data.userId || !data.content) return;

    try {
      // Persist the message
      const dto: CreateMessageDto = {
        channelId: data.channelId,
        userId: data.userId,
        content: data.content,
      };
      const message = await this.messagesService.create(dto);

      // Broadcast to all clients in the same channel
      this.server.to(data.channelId).emit('message:new', {
        ...message,
        username: data.username,
        socketId: client.id,
      });

      console.log(`📨 ${data.username} sent message in ${data.channelId}`);
    } catch (err) {
      console.error('❌ Failed to handle message:send', err);
      client.emit('error', { message: 'Failed to send message' });
    }
  }

  /** Typing indicator (with isTyping toggle) */
  @SubscribeMessage('message:typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      channelId: string;
      userId: string;
      username?: string;
      isTyping: boolean;
    },
  ) {
    if (!data.channelId || !data.userId) return;

    // Broadcast typing state to others in channel
    client.to(data.channelId).emit('user:typing', {
      userId: data.userId,
      username: data.username,
      isTyping: data.isTyping,
    });

    console.log(
      `${data.username || data.userId} is ${
        data.isTyping ? 'typing...' : 'not typing'
      } in ${data.channelId}`,
    );
  }

  /** (Optional) External trigger to broadcast a saved message */
  handleNewMessage(message: any, client?: Socket) {
    if (!message?.channelId) return;

    if (client) {
      client.broadcast
        .to(message.channelId)
        .emit('message:new', { ...message, socketId: client.id });
    } else {
      this.server.to(message.channelId).emit('message:new', { ...message });
    }
  }
}
