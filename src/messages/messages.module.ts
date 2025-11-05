import { Module } from '@nestjs/common';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { PrismaService } from '../prisma/prisma.service';
import { MessageGateway } from './messages.gateway';

@Module({
  controllers: [MessagesController],
  providers: [MessagesService, PrismaService, MessageGateway],
  exports: [MessagesService, MessageGateway],
})
export class MessagesModule {}
