import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateMessageDto {
  @ApiProperty({ example: 'Hello world!' })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiProperty({ example: 'user_cuid_123' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  // ✅ Channel ID provided via @Param — no need to send in body
  @IsOptional()
  @IsString()
  channelId?: string;

  @ApiProperty({ example: 'socket_abc123', required: false })
  @IsOptional()
  @IsString()
  socketId?: string;
}
