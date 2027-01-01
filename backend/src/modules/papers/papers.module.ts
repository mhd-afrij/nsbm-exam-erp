import { Module } from '@nestjs/common';
import { PapersController, PastPapersController } from './papers.controller';
import { PapersService } from './papers.service';

@Module({
  controllers: [PapersController, PastPapersController],
  providers: [PapersService],
  exports: [PapersService],
})
export class PapersModule {}
