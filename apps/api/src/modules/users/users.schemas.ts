import { z } from 'zod';
import {
  createUserSchema,
  paginationSchema,
  roleAssignmentSchema,
  updateUserSchema,
} from '@nsbm/shared';

export const listUsersQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  status: z.enum(['active', 'locked', 'disabled']).optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const replaceUserRolesSchema = z.object({
  roles: z.array(roleAssignmentSchema),
});
export type ReplaceUserRolesInput = z.infer<typeof replaceUserRolesSchema>;

export {
  createUserSchema,
  updateUserSchema,
  roleAssignmentSchema,
};
export type {
  CreateUserInput,
  UpdateUserInput,
  RoleAssignmentInput,
} from '@nsbm/shared';
