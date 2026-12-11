import crypto from 'crypto';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import { SessionUser, UserRole } from './auth-types';

export * from './auth-types';

export const SESSION_COOKIE_NAME = 'minpreem_clinic_session';
const SESSION_SECRET =
  process.env.AUTH_SECRET || 'minpreem-dental-clinic-local-secret-2026';

export function signSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ username, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { username: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.username) return null;
    return { username: String(parsed.username) };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) return null;

    const verified = verifySessionToken(sessionCookie);
    if (!verified?.username) return null;

    const user = await prisma.user.findUnique({
      where: { username: verified.username },
      include: {
        doctorProfile: true,
      },
    });

    if (!user || !user.isActive) return null;

    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role as UserRole,
      email: user.email,
      phone: user.phone,
      branchId: user.branchId,
      doctorId: user.doctorProfile?.id || null,
      doctorNickname: user.doctorProfile?.nickname || null,
    };
  } catch (error) {
    console.error('getCurrentUser error:', error);
    return null;
  }
}

export async function checkRolePermission(
  allowedRoles: UserRole[]
): Promise<{ authorized: boolean; user: SessionUser | null }> {
  const user = await getCurrentUser();
  if (!user) {
    return { authorized: false, user: null };
  }
  if (!allowedRoles.includes(user.role)) {
    return { authorized: false, user };
  }
  return { authorized: true, user };
}
