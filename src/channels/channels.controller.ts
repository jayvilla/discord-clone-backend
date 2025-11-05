import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ChannelsService } from './channels.service';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

class CreateChannelDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  serverId: string;

  @IsOptional()
  @IsString()
  type?: string;
}

@ApiTags('Channels')
@Controller('channels')
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  // ✅ Get a single channel by its ID
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.channelsService.findById(id);
  }

  // ✅ Create new channel
  @Post()
  async create(@Body() dto: CreateChannelDto) {
    return this.channelsService.create(dto);
  }
}
