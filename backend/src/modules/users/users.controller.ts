import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  CurrentUser,
  RequirePermission,
} from '../../common/decorators/require-permission.decorator';
import {
  CreateUserInput,
  ListUsersQuery,
  ReplaceUserRolesInput,
  RoleAssignmentInput,
  UpdateUserInput,
  createUserSchema,
  listUsersQuerySchema,
  replaceUserRolesSchema,
  roleAssignmentSchema,
  updateUserSchema,
} from './users.schemas';
import { UsersService } from './users.service';
import { ZodValidationPipe } from './zod-validation.pipe';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission('auth.manage_users')
  listUsers(
    @Query(new ZodValidationPipe(listUsersQuerySchema)) query: ListUsersQuery,
  ) {
    return this.usersService.listUsers(query);
  }

  @Get(':id')
  @RequirePermission('auth.manage_users')
  getUser(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.getUser(id);
  }

  @Post()
  @RequirePermission('auth.manage_users')
  createUser(
    @Body(new ZodValidationPipe(createUserSchema)) body: CreateUserInput,
  ) {
    return this.usersService.createUser(body);
  }

  @Patch(':id')
  @RequirePermission('auth.manage_users')
  updateUser(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserInput,
  ) {
    return this.usersService.updateUser(id, body);
  }

  @Delete(':id')
  @RequirePermission('auth.manage_users')
  deleteUser(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.usersService.deleteUser(id);
  }

  @Put(':id/roles')
  @RequirePermission('auth.manage_users')
  replaceUserRoles(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(replaceUserRolesSchema))
    body: ReplaceUserRolesInput,
    @CurrentUser('id') actorId?: string,
  ) {
    return this.usersService.replaceUserRoles(id, body.roles, actorId);
  }

  @Post(':id/roles')
  @RequirePermission('auth.manage_users')
  assignUserRole(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(roleAssignmentSchema))
    body: RoleAssignmentInput,
    @CurrentUser('id') actorId?: string,
  ) {
    return this.usersService.assignUserRole(id, body, actorId);
  }

  @Delete(':id/roles/:userRoleId')
  @RequirePermission('auth.manage_users')
  revokeUserRole(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('userRoleId', new ParseUUIDPipe()) userRoleId: string,
    @CurrentUser('id') actorId?: string,
  ) {
    return this.usersService.revokeUserRole(id, userRoleId, actorId);
  }
}

@Controller('roles')
export class RolesController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission('auth.manage_users')
  listRoles() {
    return this.usersService.listRoles();
  }
}
