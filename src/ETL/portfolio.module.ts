import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { Portfolio } from 'src/entities/portfolio.entity';
import { User } from 'src/entities/user.entity';
import { EventListenerService } from './event-listener.service';
import { EventProcessor } from './event.processor';
import { BlockCheckpoint } from 'src/entities/block-checkpoint.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Portfolio, User, BlockCheckpoint]),

    BullModule.registerQueue({
      name: 'eventQueue',
    }),
  ],
  providers: [EventListenerService, EventProcessor],
  exports: [TypeOrmModule, BullModule],
})
export class PortfolioModule {}
