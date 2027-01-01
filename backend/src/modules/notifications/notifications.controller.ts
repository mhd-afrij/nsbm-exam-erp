import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import {
  ListNotificationsQuery,
  listNotificationsQuerySchema,
} from './notifications.schemas';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  listNotifications(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Query(new ZodValidationPipe(listNotificationsQuerySchema))
    query: ListNotificationsQuery,
  ) {
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.notificationsService.listForUser(user.id, query);
  }

  @Patch(':id/read')
  markAsRead(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.notificationsService.markAsRead(user.id, id);
  }

  @Post('read-all')
  markAllAsRead(@CurrentUser() user: AuthenticatedUser | undefined) {
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.notificationsService.markAllAsRead(user.id);
  }
}
