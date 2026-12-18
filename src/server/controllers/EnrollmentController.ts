import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { EnrollmentService } from '../services/EnrollmentService.ts';

const MAX_MYSQL_INT = 2147483647;
const DB_UNAVAILABLE_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1008', 'P1017', 'P2024']);

function parseEnrollmentId(raw: string): number {
  if (!/^\d+$/.test(raw)) return NaN;
  const id = Number(raw);
  return id > 0 && id <= MAX_MYSQL_INT ? id : NaN;
}

function handleEnrollmentError(res: Response, error: unknown, context: string) {
  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientRustPanicError ||
    error instanceof Prisma.PrismaClientUnknownRequestError
  ) {
    console.error(`[${context}] Database connection error:`, error);
    return res.status(503).json({
      success: false,
      error: 'Database is temporarily unavailable. Please try again in a moment.',
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        error: 'This email address is already registered. Please use a different email or contact support.',
      });
    }
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        error: 'Enrollment not found.',
      });
    }
    if (error.code === 'P2000') {
      return res.status(400).json({
        success: false,
        error: 'One or more fields exceed the maximum allowed length.',
      });
    }
    if (DB_UNAVAILABLE_CODES.has(error.code)) {
      console.error(`[${context}] Database unavailable (${error.code}):`, error);
      return res.status(503).json({
        success: false,
        error: 'Database is temporarily unavailable. Please try again in a moment.',
      });
    }
    console.error(`[${context}] Database error (${error.code}):`, error);
    return res.status(500).json({
      success: false,
      error: 'A server database error occurred. Please try again later.',
    });
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    console.error(`[${context}] Database validation error:`, error);
    return res.status(400).json({
      success: false,
      error: 'Invalid enrollment data submitted.',
    });
  }

  const message = error instanceof Error ? error.message : '';

  if (message === 'DATABASE_URL is not set') {
    console.error(`[${context}] Missing DATABASE_URL`);
    return res.status(503).json({
      success: false,
      error: 'Database is temporarily unavailable. Please try again in a moment.',
    });
  }

  if (message.includes('already registered')) {
    return res.status(409).json({ success: false, error: message });
  }

  if (message.toLowerCase().includes('not found') || message.startsWith('No application found')) {
    return res.status(404).json({ success: false, error: message });
  }

  const isValidationError =
    message.startsWith('The field ') ||
    message.startsWith('Please enter ') ||
    message.startsWith('Invalid ') ||
    message.endsWith('is required.');

  if (isValidationError) {
    console.warn(`[${context}] Validation failed:`, message);
    return res.status(400).json({ success: false, error: message });
  }

  console.error(`[${context}] Unexpected error:`, error);
  return res.status(500).json({
    success: false,
    error: 'An unexpected error occurred. Please try again later.',
  });
}

export class EnrollmentController {
  static async createEnrollment(req: Request, res: Response) {
    try {
      const enrollment = await EnrollmentService.enroll(req.body ?? {});
      res.status(201).json({
        success: true,
        message: 'Enrollment completed successfully.',
        data: enrollment,
      });
    } catch (error) {
      return handleEnrollmentError(res, error, 'createEnrollment');
    }
  }

  static async getAllEnrollments(_req: Request, res: Response) {
    try {
      const enrollments = await EnrollmentService.getAllEnrollments();
      res.status(200).json({
        success: true,
        data: enrollments,
      });
    } catch (error) {
      return handleEnrollmentError(res, error, 'getAllEnrollments');
    }
  }

  static async getEnrollmentById(req: Request, res: Response) {
    try {
      const id = parseEnrollmentId(req.params.id);
      const enrollment = await EnrollmentService.getEnrollmentById(id);
      res.status(200).json({
        success: true,
        data: enrollment,
      });
    } catch (error) {
      return handleEnrollmentError(res, error, `getEnrollmentById:${req.params.id}`);
    }
  }

  static async updateEnrollmentStatus(req: Request, res: Response) {
    try {
      const id = parseEnrollmentId(req.params.id);
      const { status } = req.body ?? {};

      if (!status || typeof status !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Status is required.',
        });
      }

      const updatedEnrollment = await EnrollmentService.updateEnrollmentStatus(id, status);
      res.status(200).json({
        success: true,
        message: `Enrollment status updated to ${status}.`,
        data: updatedEnrollment,
      });
    } catch (error) {
      return handleEnrollmentError(res, error, `updateEnrollmentStatus:${req.params.id}`);
    }
  }

  static async deleteEnrollment(req: Request, res: Response) {
    try {
      const id = parseEnrollmentId(req.params.id);
      await EnrollmentService.deleteEnrollment(id);
      res.status(200).json({
        success: true,
        message: 'Enrollment deleted successfully.',
      });
    } catch (error) {
      return handleEnrollmentError(res, error, `deleteEnrollment:${req.params.id}`);
    }
  }

  static async trackEnrollment(req: Request, res: Response) {
    try {
      const { query } = req.query;
      if (!query || typeof query !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Query parameter is required.',
        });
      }

      const enrollment = await EnrollmentService.getEnrollmentByRefOrEmail(query);
      res.status(200).json({
        success: true,
        data: enrollment,
      });
    } catch (error) {
      return handleEnrollmentError(res, error, 'trackEnrollment');
    }
  }

  static async updateEnrollmentAdminNotes(req: Request, res: Response) {
    try {
      const id = parseEnrollmentId(req.params.id);
      const { adminNotes } = req.body ?? {};

      const updatedEnrollment = await EnrollmentService.updateEnrollmentAdminNotes(id, adminNotes);
      res.status(200).json({
        success: true,
        message: 'Administrative notes updated.',
        data: updatedEnrollment,
      });
    } catch (error) {
      return handleEnrollmentError(res, error, `updateEnrollmentAdminNotes:${req.params.id}`);
    }
  }

  static async getStats(_req: Request, res: Response) {
    try {
      const stats = await EnrollmentService.getStats();
      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error) {
      return handleEnrollmentError(res, error, 'getStats');
    }
  }
}