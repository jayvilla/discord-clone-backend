import {
  WebSocketGateway,
  SubscribeMessage,
  WebSocketServer,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

interface VoiceUser {
  socketId: string;
  userId: string;
  username: string;
}

@WebSocketGateway({
  cors: { origin: ['http://localhost:3000'], credentials: true },
  namespace: '/voice', // ✅ isolate voice from chat namespace
})
export class VoiceGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  /** Tracks all active users per voice channel */
  private channelUsers = new Map<string, VoiceUser[]>();

  /** Maps socket.id → channelId (reverse lookup) */
  private clientChannels = new Map<string, string>();

  // ─────────────────────────────
  // Connection lifecycle
  // ─────────────────────────────

  handleConnection(client: Socket) {
    console.log(`🎧 Voice client connected: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    const channelId = this.clientChannels.get(client.id);
    if (!channelId) return;

    // Clean up user from in-memory maps
    const users = this.channelUsers.get(channelId) || [];
    const updated = users.filter((u) => u.socketId !== client.id);
    this.channelUsers.set(channelId, updated);
    this.clientChannels.delete(client.id);

    // Broadcast updated list and leave event
    this.server
      .to(channelId)
      .emit('voice:users', { channelId, users: updated });
    this.server.to(channelId).emit('voice:userLeft', { userId: client.id });

    console.log(`🔇 Client ${client.id} disconnected from ${channelId}`);
  }

  // ─────────────────────────────
  // Join / Leave
  // ─────────────────────────────

  @SubscribeMessage('voice:join')
  async handleJoinVoice(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { channelId: string; userId: string; username: string },
  ) {
    const { channelId, userId, username } = payload;
    if (!channelId || !userId) return;

    client.join(channelId);
    this.clientChannels.set(client.id, channelId);

    // 🔍 Clean stale sockets before updating map
    const allSockets = await this.server.in(channelId).fetchSockets();
    const validIds = allSockets.map((s) => s.id);
    const existing = (this.channelUsers.get(channelId) || []).filter((u) =>
      validIds.includes(u.socketId),
    );

    // Add current user
    const exists = existing.find((u) => u.userId === userId);
    if (!exists) existing.push({ socketId: client.id, userId, username });
    this.channelUsers.set(channelId, existing);

    // Broadcast join + updated list
    this.server.to(channelId).emit('voice:userJoined', {
      user: { userId, username },
    });
    this.server
      .to(channelId)
      .emit('voice:users', { channelId, users: existing });

    console.log(`🎤 ${username} joined voice ${channelId}`);
  }

  @SubscribeMessage('voice:leave')
  async handleLeaveVoice(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { channelId: string; userId: string },
  ) {
    const { channelId, userId } = payload;
    if (!channelId || !userId) return;

    client.leave(channelId);
    this.clientChannels.delete(client.id);

    const users = this.channelUsers.get(channelId) || [];
    const updated = users.filter((u) => u.userId !== userId);
    this.channelUsers.set(channelId, updated);

    this.server
      .to(channelId)
      .emit('voice:users', { channelId, users: updated });
    this.server.to(channelId).emit('voice:userLeft', { userId });

    console.log(`🔇 ${userId} left voice ${channelId}`);
  }

  // ─────────────────────────────
  // Speaking indicator (optional)
  // ─────────────────────────────

  @SubscribeMessage('voice:speaking')
  handleSpeaking(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { channelId: string; userId: string; isSpeaking: boolean },
  ) {
    const { channelId, userId, isSpeaking } = payload;
    if (!channelId || !userId) return;
    this.server
      .to(channelId)
      .emit('voice:userSpeaking', { userId, isSpeaking });
  }

  // ─────────────────────────────
  // WebRTC signaling passthrough
  // ─────────────────────────────

  @SubscribeMessage('webrtc:offer')
  handleOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      channelId: string;
      offer: RTCSessionDescriptionInit;
      to: string;
    },
  ) {
    this.server.to(payload.to).emit('webrtc:offer', {
      from: client.id,
      offer: payload.offer,
    });
  }

  @SubscribeMessage('webrtc:answer')
  handleAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { to: string; answer: RTCSessionDescriptionInit },
  ) {
    this.server.to(payload.to).emit('webrtc:answer', {
      from: client.id,
      answer: payload.answer,
    });
  }

  @SubscribeMessage('webrtc:candidate')
  handleIceCandidate(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { to: string; candidate: RTCIceCandidateInit },
  ) {
    this.server.to(payload.to).emit('webrtc:candidate', {
      from: client.id,
      candidate: payload.candidate,
    });
  }
}
