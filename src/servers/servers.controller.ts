import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ServersService } from './servers.service';
import { ChannelsService } from '../channels/channels.service'; // ✅ import ChannelsService

@Controller('servers')
export class ServersController {
  constructor(
    private readonly serversService: ServersService,
    private readonly channelsService: ChannelsService, // ✅ inject ChannelsService
  ) {}

  // ─────────────────────────────────────────────
  // GET /servers
  // ─────────────────────────────────────────────
  @Get()
  async getAllServers() {
    try {
      return await this.serversService.findAll();
    } catch (error) {
      console.error('Error fetching servers:', error);
      throw new HttpException(
        'Failed to fetch servers',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ─────────────────────────────────────────────
  // GET /servers/:id
  // ─────────────────────────────────────────────
  @Get(':id')
  async getServerById(@Param('id') id: string) {
    try {
      const server = await this.serversService.findOne(id);
      if (!server) {
        throw new HttpException('Server not found', HttpStatus.NOT_FOUND);
      }
      return server;
    } catch (error) {
      if (error instanceof HttpException) throw error;

      console.error('Error fetching server by ID:', error);
      throw new HttpException(
        'Failed to fetch server',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ─────────────────────────────────────────────
  // ✅ NEW: GET /servers/:serverId/channels
  // ─────────────────────────────────────────────
  @Get(':serverId/channels')
  async getServerChannels(@Param('serverId') serverId: string) {
    try {
      const channels = await this.channelsService.findAll(serverId);
      return channels;
    } catch (error) {
      console.error('Error fetching channels for server:', error);
      throw new HttpException(
        'Failed to fetch channels for server',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ─────────────────────────────────────────────
  // POST /servers
  // ─────────────────────────────────────────────
  @Post()
  async createServer(
    @Body()
    body: {
      name: string;
      ownerId: string;
      iconUrl?: string;
    },
  ) {
    try {
      if (!body.name || !body.ownerId) {
        throw new HttpException(
          'Missing name or ownerId',
          HttpStatus.BAD_REQUEST,
        );
      }

      return await this.serversService.create({
        name: body.name,
        ownerId: body.ownerId,
        iconUrl: body.iconUrl,
      });
    } catch (error) {
      console.error('Error creating server:', error);
      throw new HttpException(
        'Failed to create server',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // ─────────────────────────────────────────────
  // DELETE /servers/:id
  // ─────────────────────────────────────────────
  @Delete(':id')
  async deleteServer(@Param('id') id: string) {
    try {
      const deleted = await this.serversService.delete(id);
      return { message: 'Server deleted', id: deleted.id };
    } catch (error) {
      console.error('Error deleting server:', error);
      throw new HttpException(
        'Failed to delete server',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
