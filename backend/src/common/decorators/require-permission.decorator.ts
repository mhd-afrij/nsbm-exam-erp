import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'permission';
export const IS_PUBLIC_KEY = 'isPublic';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  status: string;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  roles: string[];
  permissions: string[];
  scopes: Array<{
    roleCode: string;
    scopeType: string;
    scopeId: string | null;
  }>;
  sessionId: string;
  allFacultiesAccess?: boolean;
  authorizedFaculties?: Array<{ id: string; code: string; name: string }>;
}

export const RequirePermission = (permission: string) =>
  SetMetadata(PERMISSION_KEY, permission);

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) return undefined;
    return data ? user[data] : user;
  },
);
