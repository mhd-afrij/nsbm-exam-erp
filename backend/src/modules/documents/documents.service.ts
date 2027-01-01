import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PERMISSIONS } from '@nsbm/shared';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateTranscriptRequestInput,
  DownloadTranscriptQuery,
  IssueTranscriptInput,
  ListTranscriptRequestsQuery,
} from './documents.schemas';

interface SignedTranscriptPayload {
  transcriptRequestId: string;
  studentId: string;
  exp: number;
}

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  private getSigningSecret(): string {
    return (
      process.env.TRANSCRIPT_SIGNING_SECRET ??
      process.env.JWT_SECRET ??
      'nsbm-transcript-signing-secret'
    );
  }

  signDownloadToken(payload: SignedTranscriptPayload): string {
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
      'base64url',
    );
    const signature = createHmac('sha256', this.getSigningSecret())
      .update(encodedPayload)
      .digest('base64url');
    return `${encodedPayload}.${signature}`;
  }

  verifyDownloadToken(token: string): SignedTranscriptPayload | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) return null;

    const expectedSig = createHmac('sha256', this.getSigningSecret())
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return null;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as SignedTranscriptPayload;

      if (
        !parsed.transcriptRequestId ||
        !parsed.studentId ||
        typeof parsed.exp !== 'number'
      ) {
        return null;
      }

      if (Date.now() > parsed.exp) {
        return null;
      }

      return parsed;
    } catch {
      return null;
    }
  }

  async requestTranscript(
    user: AuthenticatedUser,
    _input: CreateTranscriptRequestInput,
  ) {
    const student = await this.prisma.student.findFirst({
      where: { userId: user.id, deletedAt: null },
      select: { id: true },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found for current user');
    }

    return this.prisma.transcriptRequest.create({
      data: {
        studentId: student.id,
        status: 'requested',
      },
    });
  }

  async listTranscriptRequests(
    user: AuthenticatedUser,
    query: ListTranscriptRequestsQuery,
  ) {
    const isOfficer = user.permissions.includes(PERMISSIONS.TRANSCRIPT_ISSUE);

    let studentIdFilter: string | undefined;
    if (!isOfficer) {
      const student = await this.prisma.student.findFirst({
        where: { userId: user.id, deletedAt: null },
        select: { id: true },
      });

      if (!student) {
        throw new NotFoundException(
          'Student profile not found for current user',
        );
      }
      studentIdFilter = student.id;
    }

    const where = {
      deletedAt: null,
      ...(studentIdFilter ? { studentId: studentIdFilter } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const skip = (query.page - 1) * query.pageSize;

    const [items, total] = await Promise.all([
      this.prisma.transcriptRequest.findMany({
        where,
        include: {
          student: {
            select: {
              id: true,
              registrationNo: true,
              user: { select: { id: true, fullName: true, email: true } },
            },
          },
          transcripts: {
            orderBy: { issuedAt: 'desc' },
          },
        },
        orderBy: [{ requestedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.pageSize,
      }),
      this.prisma.transcriptRequest.count({ where }),
    ]);

    return {
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize) || 1,
      },
    };
  }

  async issueTranscript(
    id: string,
    user: AuthenticatedUser,
    input: IssueTranscriptInput,
  ) {
    const request = await this.prisma.transcriptRequest.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, studentId: true, status: true },
    });

    if (!request) {
      throw new NotFoundException(`Transcript request ${id} not found`);
    }

    if (request.status === 'rejected') {
      throw new ConflictException(
        `Transcript request ${id} has been rejected and cannot be issued`,
      );
    }

    const now = new Date();
    const fileKey = `transcripts/${request.studentId}/${request.id}.json`;
    const exp = now.getTime() + input.expiresInSeconds * 1000;
    const downloadToken = this.signDownloadToken({
      transcriptRequestId: request.id,
      studentId: request.studentId,
      exp,
    });
    const downloadUrl = `/api/v1/transcripts/${request.id}/download?token=${downloadToken}`;

    return this.prisma.$transaction(async (tx) => {
      const transcript = await tx.transcript.create({
        data: {
          studentId: request.studentId,
          transcriptRequestId: request.id,
          fileKey,
          issuedBy: user.id,
          issuedAt: now,
        },
      });

      const updatedRequest = await tx.transcriptRequest.update({
        where: { id: request.id },
        data: {
          status: 'issued',
          issuedAt: now,
        },
      });

      return {
        request: updatedRequest,
        transcript,
        downloadToken,
        downloadUrl,
        expiresAt: new Date(exp).toISOString(),
      };
    });
  }

  async downloadTranscript(
    id: string,
    user: AuthenticatedUser,
    query: DownloadTranscriptQuery,
  ) {
    const request = await this.prisma.transcriptRequest.findFirst({
      where: { id, deletedAt: null },
      include: {
        student: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            programme: {
              select: {
                id: true,
                name: true,
                code: true,
                degreeType: true,
                department: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    faculty: { select: { id: true, name: true, code: true } },
                  },
                },
              },
            },
          },
        },
        transcripts: {
          orderBy: { issuedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!request) {
      throw new NotFoundException(`Transcript request ${id} not found`);
    }

    if (query.token) {
      const verified = this.verifyDownloadToken(query.token);
      if (
        !verified ||
        verified.transcriptRequestId !== request.id ||
        verified.studentId !== request.studentId
      ) {
        throw new ForbiddenException('Invalid or expired transcript download token');
      }
    } else {
      const isOfficer = user.permissions.includes(PERMISSIONS.TRANSCRIPT_ISSUE);
      const isOwner = request.student.userId === user.id;
      if (!isOfficer && !isOwner) {
        throw new ForbiddenException(
          'You do not have permission to download this transcript',
        );
      }
    }

    if (request.status !== 'issued' || request.transcripts.length === 0) {
      throw new ConflictException(
        `Transcript for request ${id} has not been issued yet`,
      );
    }

    const latestTranscript = request.transcripts[0];

    const [rawResults, gpaCalculations] = await Promise.all([
      this.prisma.result.findMany({
        where: { studentId: request.studentId, deletedAt: null },
        include: {
          courseOffering: {
            select: {
              id: true,
              semesterId: true,
              course: {
                select: { id: true, code: true, title: true, credits: true },
              },
              semester: {
                select: {
                  id: true,
                  semesterNumber: true,
                  academicYear: { select: { id: true, yearLabel: true } },
                },
              },
            },
          },
          gradeSheet: {
            select: { id: true, versionNo: true },
          },
        },
        orderBy: [
          { gradeSheet: { versionNo: 'desc' } },
          { publishedAt: 'desc' },
        ],
      }),
      this.prisma.gpaCalculation.findMany({
        where: { studentId: request.studentId },
        orderBy: { calculatedAt: 'desc' },
      }),
    ]);

    // Deduplicate by courseOfferingId so the latest published grade version is used.
    const latestResultsByOffering = new Map<
      string,
      (typeof rawResults)[number]
    >();
    for (const r of rawResults) {
      if (!latestResultsByOffering.has(r.courseOfferingId)) {
        latestResultsByOffering.set(r.courseOfferingId, r);
      }
    }

    const latestGpaBySemester = new Map<
      string,
      (typeof gpaCalculations)[number]
    >();
    for (const calc of gpaCalculations) {
      if (!latestGpaBySemester.has(calc.semesterId)) {
        latestGpaBySemester.set(calc.semesterId, calc);
      }
    }

    const latestCalc = gpaCalculations[0] ?? null;

    return {
      transcriptId: latestTranscript.id,
      transcriptRequestId: request.id,
      fileKey: latestTranscript.fileKey,
      issuedAt: latestTranscript.issuedAt,
      issuedBy: latestTranscript.issuedBy,
      student: {
        id: request.student.id,
        registrationNo: request.student.registrationNo,
        fullName: request.student.user?.fullName ?? null,
        email: request.student.user?.email ?? null,
        currentYear: request.student.currentYear,
        status: request.student.status,
        programme: request.student.programme ?? null,
      },
      courses: Array.from(latestResultsByOffering.values()).map((r) => ({
        resultId: r.id,
        courseOfferingId: r.courseOfferingId,
        courseCode: r.courseOffering.course.code,
        courseTitle: r.courseOffering.course.title,
        credits: r.credits,
        gradeLetter: r.gradeLetter,
        gradePoints: Number(r.gradePoints),
        gradeSheetVersion: r.gradeSheet.versionNo,
        semesterId: r.courseOffering.semesterId,
        semesterNumber: r.courseOffering.semester.semesterNumber,
        academicYear: r.courseOffering.semester.academicYear.yearLabel,
        publishedAt: r.publishedAt,
      })),
      gpaSummary: {
        latestCgpa: latestCalc ? Number(latestCalc.cgpa) : null,
        totalCredits: latestCalc ? latestCalc.totalCredits : 0,
        semesters: Array.from(latestGpaBySemester.values()).map((c) => ({
          semesterId: c.semesterId,
          gpa: Number(c.gpa),
          cgpa: Number(c.cgpa),
          totalCredits: c.totalCredits,
          calculatedAt: c.calculatedAt,
        })),
      },
    };
  }
}
