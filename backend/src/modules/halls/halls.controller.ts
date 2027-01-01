import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import {
  CreateHallInput,
  ListHallsQuery,
  UpdateHallInput,
  createHallSchema,
  listHallsQuerySchema,
  updateHallSchema,
} from './halls.schemas';
import { HallsService } from './halls.service';

@Controller('halls')
export class HallsController {
  constructor(private readonly hallsService: HallsService) {}

  @Get()
  listHalls(
    @Query(new ZodValidationPipe(listHallsQuerySchema))
    query: ListHallsQuery,
  ) {
    return this.hallsService.listHalls(query);
  }

  @Get(':id')
  getHall(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.hallsService.getHall(id);
  }

  @Post()
  @RequirePermission(PERMISSIONS.HALL_ALLOCATE)
  createHall(
    @Body(new ZodValidationPipe(createHallSchema)) body: CreateHallInput,
  ) {
    return this.hallsService.createHall(body);
  }

  @Patch(':id')
  @RequirePermission(PERMISSIONS.HALL_ALLOCATE)
  updateHall(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateHallSchema)) body: UpdateHallInput,
  ) {
    return this.hallsService.updateHall(id, body);
  }

  @Delete(':id')
  @RequirePermission(PERMISSIONS.HALL_ALLOCATE)
  deleteHall(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.hallsService.deleteHall(id);
  }
}
