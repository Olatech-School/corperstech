import { getPrisma } from '../db.ts';

export interface CreateEnrollmentInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  stateOfOrigin: string;
  stateOfService: string;
  localGovernment: string;
  nyscBatch: string;
  ppa: string;
  course: string;
  transportationOption: string;
  pickupLocation?: string | null;
  whyInterested: string;
  previousTechExperience: string;
  laptopAvailable: string;
}

const MAX_MYSQL_INT = 2147483647;

export class EnrollmentRepository {
  static async create(data: CreateEnrollmentInput) {
    const prisma = getPrisma();
    return await prisma.enrollment.create({
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.trim().toLowerCase(),
        phone: data.phone,
        gender: data.gender,
        dateOfBirth: data.dateOfBirth,
        stateOfOrigin: data.stateOfOrigin,
        stateOfService: data.stateOfService,
        localGovernment: data.localGovernment,
        nyscBatch: data.nyscBatch,
        ppa: data.ppa,
        course: data.course,
        transportationOption: data.transportationOption,
        pickupLocation: data.pickupLocation ?? null,
        whyInterested: data.whyInterested,
        previousTechExperience: data.previousTechExperience,
        laptopAvailable: data.laptopAvailable,
        status: 'Pending',
      },
    });
  }

  static async findAll() {
    const prisma = getPrisma();
    return await prisma.enrollment.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  static async findById(id: number) {
    const prisma = getPrisma();
    return await prisma.enrollment.findUnique({
      where: { id },
    });
  }

  static async findByEmail(email: string) {
    const prisma = getPrisma();
    return await prisma.enrollment.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
  }

  static async updateStatus(id: number, status: string) {
    const prisma = getPrisma();
    return await prisma.enrollment.update({
      where: { id },
      data: { status },
    });
  }

  static async updateAdminNotes(id: number, adminNotes: string | null) {
    const prisma = getPrisma();
    return await prisma.enrollment.update({
      where: { id },
      data: { adminNotes },
    });
  }

  static async findByRefOrEmail(refOrEmail: string) {
    const prisma = getPrisma();
    const cleanInput = refOrEmail.trim();
    let idMatch: number | null = null;

    const match = cleanInput.match(/^CT-\d{4}-(\d+)$/i);
    if (match) {
      idMatch = Number(match[1]);
    } else if (/^\d+$/.test(cleanInput)) {
      idMatch = Number(cleanInput);
    }

    if (idMatch !== null && Number.isInteger(idMatch) && idMatch > 0 && idMatch <= MAX_MYSQL_INT) {
      const record = await prisma.enrollment.findUnique({
        where: { id: idMatch },
      });
      if (record) return record;
    }

    return await prisma.enrollment.findUnique({
      where: { email: cleanInput.toLowerCase() },
    });
  }

  static async delete(id: number) {
    const prisma = getPrisma();
    return await prisma.enrollment.delete({
      where: { id },
    });
  }
}