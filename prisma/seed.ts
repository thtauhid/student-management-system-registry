import { PrismaClient, type EnrolmentStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const db = new PrismaClient();

const DAY = 1000 * 60 * 60 * 24;
/** Date `days` from today (negative = past), at noon local time. */
function daysFromNow(days: number): Date {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(12, 0, 0, 0);
  return d;
}

const STAFF_PASSWORD = "staff-demo-pass";
const STUDENT_PASSWORD = "student-demo-pass";

async function writeFakeUpload(originalName: string): Promise<{ storageName: string; mimeType: string; fileSize: number }> {
  const isPdf = originalName.toLowerCase().endsWith(".pdf");
  const ext = isPdf ? ".pdf" : ".docx";
  const mimeType = isPdf
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const content = isPdf
    ? Buffer.from("%PDF-1.4\n% Seeded demonstration submission file.\n")
    : Buffer.from("PK\x03\x04 seeded demonstration submission file");
  const storageName = `${randomUUID()}${ext}`;
  const dir = path.isAbsolute(process.env.UPLOAD_DIR ?? "")
    ? (process.env.UPLOAD_DIR as string)
    : path.join(process.cwd(), process.env.UPLOAD_DIR ?? "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, storageName), content);
  return { storageName, mimeType, fileSize: content.length };
}

async function main() {
  // Clean slate (children first).
  await db.auditLog.deleteMany();
  await db.grade.deleteMany();
  await db.submissionVersion.deleteMany();
  await db.submission.deleteMany();
  await db.payment.deleteMany();
  await db.feeCharge.deleteMany();
  await db.studentStatusHistory.deleteMany();
  await db.assessment.deleteMany();
  await db.user.deleteMany();
  await db.student.deleteMany();
  await db.programme.deleteMany();
  await db.studentIdCounter.deleteMany();

  const staffHash = await bcrypt.hash(STAFF_PASSWORD, 10);
  const studentHash = await bcrypt.hash(STUDENT_PASSWORD, 10);

  const staff = await db.user.create({
    data: {
      email: "amina@staff.local",
      passwordHash: staffHash,
      name: "Amina Rahman",
      role: "STAFF",
    },
  });

  const bsc = await db.programme.create({
    data: { code: "BSC-CS", name: "BSc Computer Science", defaultFee: "9250", durationYears: 3 },
  });
  const msc = await db.programme.create({
    data: { code: "MSC-DS", name: "MSc Data Science", defaultFee: "11500", durationYears: 1 },
  });

  await db.studentIdCounter.create({ data: { year: 2026, lastSequence: 6 } });

  type StudentSeed = {
    studentId: string;
    fullName: string;
    email: string;
    dob: string;
    programmeId: string;
    year: number;
    status: EnrolmentStatus;
    loginEmail: string;
  };
  const studentSeeds: StudentSeed[] = [
    { studentId: "SMS-2026-0001", fullName: "Zara Ahmed", email: "zara@example.com", dob: "2004-05-17", programmeId: bsc.id, year: 2026, status: "Enrolled", loginEmail: "zara@student.local" },
    { studentId: "SMS-2026-0002", fullName: "Daniel Osei", email: "daniel@example.com", dob: "2004-03-12", programmeId: bsc.id, year: 2026, status: "Enrolled", loginEmail: "daniel@student.local" },
    { studentId: "SMS-2026-0003", fullName: "Priya Nair", email: "priya@example.com", dob: "2003-11-02", programmeId: msc.id, year: 2026, status: "Deferred", loginEmail: "priya@student.local" },
    { studentId: "SMS-2026-0004", fullName: "Marcus Lee", email: "marcus@example.com", dob: "2004-08-25", programmeId: bsc.id, year: 2025, status: "Withdrawn", loginEmail: "marcus@student.local" },
    { studentId: "SMS-2026-0005", fullName: "Fatima Khan", email: "fatima@example.com", dob: "2003-01-30", programmeId: msc.id, year: 2026, status: "Enrolled", loginEmail: "fatima@student.local" },
    { studentId: "SMS-2026-0006", fullName: "Tom Becker", email: "tom@example.com", dob: "2002-06-19", programmeId: bsc.id, year: 2024, status: "Completed", loginEmail: "tom@student.local" },
  ];

  const students = new Map<string, { id: string; programmeId: string }>();
  for (const seed of studentSeeds) {
    const student = await db.student.create({
      data: {
        studentId: seed.studentId,
        fullName: seed.fullName,
        email: seed.email,
        dateOfBirth: new Date(seed.dob),
        programmeId: seed.programmeId,
        academicYear: seed.year,
        enrolmentStatus: seed.status,
      },
    });
    students.set(seed.studentId, { id: student.id, programmeId: seed.programmeId });
    await db.user.create({
      data: {
        email: seed.loginEmail,
        passwordHash: studentHash,
        name: seed.fullName,
        role: "STUDENT",
        studentId: student.id,
      },
    });
  }
  const S = (code: string) => students.get(code)!;

  // Fees & payments (balances: Zara £0, Daniel £1,250 overdue 42d, Priya £3,400 due in 25d,
  // Marcus £850 overdue 18d, Fatima £3,000 due in 18d, Tom £0).
  const feeSeeds: { student: string; programmeId: string; year: number; amount: string; dueInDays: number; desc: string }[] = [
    { student: "SMS-2026-0001", programmeId: bsc.id, year: 2026, amount: "9250", dueInDays: -30, desc: "BSc Computer Science 2026 tuition" },
    { student: "SMS-2026-0002", programmeId: bsc.id, year: 2026, amount: "9250", dueInDays: -42, desc: "BSc Computer Science 2026 tuition" },
    { student: "SMS-2026-0003", programmeId: msc.id, year: 2026, amount: "11500", dueInDays: 25, desc: "MSc Data Science 2026 tuition" },
    { student: "SMS-2026-0004", programmeId: bsc.id, year: 2025, amount: "9250", dueInDays: -18, desc: "BSc Computer Science 2025 tuition" },
    { student: "SMS-2026-0005", programmeId: msc.id, year: 2026, amount: "11500", dueInDays: 18, desc: "MSc Data Science 2026 tuition" },
    { student: "SMS-2026-0006", programmeId: bsc.id, year: 2024, amount: "9250", dueInDays: -300, desc: "BSc Computer Science 2024 tuition" },
  ];
  for (const fee of feeSeeds) {
    await db.feeCharge.create({
      data: {
        studentId: S(fee.student).id,
        programmeId: fee.programmeId,
        academicYear: fee.year,
        amount: fee.amount,
        dueDate: daysFromNow(fee.dueInDays),
        // Fees were assigned ~100 days before their due date (keeps demo statements chronological).
        createdAt: daysFromNow(fee.dueInDays - 100),
        description: fee.desc,
      },
    });
  }

  const paymentSeeds: { student: string; amount: string; daysAgo: number; reference: string }[] = [
    { student: "SMS-2026-0001", amount: "9250", daysAgo: 40, reference: "REF-7701" },
    { student: "SMS-2026-0002", amount: "5000", daysAgo: 74, reference: "REF-8841" },
    { student: "SMS-2026-0002", amount: "3000", daysAgo: 47, reference: "REF-9027" },
    { student: "SMS-2026-0003", amount: "5000", daysAgo: 60, reference: "REF-8003" },
    { student: "SMS-2026-0003", amount: "3100", daysAgo: 20, reference: "REF-8450" },
    { student: "SMS-2026-0004", amount: "8400", daysAgo: 50, reference: "REF-8104" },
    { student: "SMS-2026-0005", amount: "5000", daysAgo: 73, reference: "REF-7731" },
    { student: "SMS-2026-0005", amount: "3500", daysAgo: 24, reference: "REF-9102" },
    { student: "SMS-2026-0006", amount: "9250", daysAgo: 300, reference: "REF-6100" },
  ];
  for (const p of paymentSeeds) {
    await db.payment.create({
      data: {
        studentId: S(p.student).id,
        amount: p.amount,
        paidAt: daysFromNow(-p.daysAgo),
        reference: p.reference,
        method: "Bank transfer",
        recordedByUserId: staff.id,
      },
    });
  }

  // Daniel's deferral story (status history).
  const daniel = S("SMS-2026-0002");
  await db.studentStatusHistory.createMany({
    data: [
      { studentId: daniel.id, fromStatus: null, toStatus: "Enrolled", changedByUserId: staff.id, changedAt: daysFromNow(-90) },
      { studentId: daniel.id, fromStatus: "Enrolled", toStatus: "Deferred", reason: "Interrupted studies — caring responsibilities", changedByUserId: staff.id, changedAt: daysFromNow(-43) },
      { studentId: daniel.id, fromStatus: "Deferred", toStatus: "Enrolled", reason: "Returned after deferral", changedByUserId: staff.id, changedAt: daysFromNow(-25) },
    ],
  });

  // Assessments.
  const cs101 = await db.assessment.create({
    data: { title: "Algorithms Coursework", module: "CS101 Algorithms", deadline: daysFromNow(2), createdByUserId: staff.id },
  });
  const ds520 = await db.assessment.create({
    data: { title: "Statistics Assignment", module: "DS520 Statistics", deadline: daysFromNow(-3), createdByUserId: staff.id },
  });
  const cs204 = await db.assessment.create({
    data: { title: "Database Project", module: "CS204 Databases", deadline: daysFromNow(12), createdByUserId: staff.id },
  });

  async function addSubmission(assessmentId: string, deadline: Date, studentCode: string, originalName: string, submittedAt: Date) {
    const submission = await db.submission.create({
      data: {
        assessmentId,
        studentId: S(studentCode).id,
        firstSubmittedAt: submittedAt,
        updatedAt: submittedAt,
      },
    });
    const file = await writeFakeUpload(originalName);
    await db.submissionVersion.create({
      data: {
        submissionId: submission.id,
        fileName: originalName,
        storagePath: file.storageName,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        submittedAt,
        isLate: submittedAt.getTime() > deadline.getTime(),
      },
    });
    return submission;
  }

  async function addGrade(assessmentId: string, studentCode: string, score: number, published: boolean) {
    await db.grade.create({
      data: {
        assessmentId,
        studentId: S(studentCode).id,
        score,
        published,
        publishedAt: published ? daysFromNow(-1) : null,
        enteredByUserId: staff.id,
        publishedByUserId: published ? staff.id : null,
      },
    });
  }

  // CS101 (open, due in 2 days): 4 submitted, 1 graded+published, 1 graded+withheld.
  await addSubmission(cs101.id, cs101.deadline, "SMS-2026-0001", "zara-algorithms.pdf", daysFromNow(-2));
  await addGrade(cs101.id, "SMS-2026-0001", 78, true);
  await addSubmission(cs101.id, cs101.deadline, "SMS-2026-0002", "daniel-algorithms.docx", daysFromNow(-1));
  await addGrade(cs101.id, "SMS-2026-0002", 55, false);
  await addSubmission(cs101.id, cs101.deadline, "SMS-2026-0005", "fatima-algorithms.pdf", new Date(Date.now() - 2 * 60 * 60 * 1000));
  await addSubmission(cs101.id, cs101.deadline, "SMS-2026-0004", "marcus-algorithms.pdf", daysFromNow(-2));

  // DS520 (closed 3 days ago): all 6 submitted; Fatima + Tom late.
  await addSubmission(ds520.id, ds520.deadline, "SMS-2026-0001", "zara-statistics.pdf", daysFromNow(-5));
  await addGrade(ds520.id, "SMS-2026-0001", 81, true);
  await addSubmission(ds520.id, ds520.deadline, "SMS-2026-0002", "daniel-statistics.docx", daysFromNow(-4));
  await addGrade(ds520.id, "SMS-2026-0002", 47, true);
  await addSubmission(ds520.id, ds520.deadline, "SMS-2026-0003", "priya-statistics.pdf", daysFromNow(-4));
  await addGrade(ds520.id, "SMS-2026-0003", 64, true);
  await addSubmission(ds520.id, ds520.deadline, "SMS-2026-0004", "marcus-statistics.pdf", daysFromNow(-5));
  const fatimaDs520At = new Date(ds520.deadline.getTime() + 3 * DAY + 6 * 60 * 60 * 1000);
  await addSubmission(ds520.id, ds520.deadline, "SMS-2026-0005", "fatima-statistics.docx", fatimaDs520At);
  await addGrade(ds520.id, "SMS-2026-0005", 78, true);
  const tomDs520At = new Date(ds520.deadline.getTime() + 2 * DAY);
  await addSubmission(ds520.id, ds520.deadline, "SMS-2026-0006", "tom-statistics.docx", tomDs520At);
  await addGrade(ds520.id, "SMS-2026-0006", 38, false);

  // CS204 (open, due in 12 days): 2 submitted, ungraded.
  await addSubmission(cs204.id, cs204.deadline, "SMS-2026-0001", "zara-database.pdf", daysFromNow(-1));
  await addSubmission(cs204.id, cs204.deadline, "SMS-2026-0002", "daniel-database.docx", daysFromNow(-3));

  // Sample audit entries.
  await db.auditLog.createMany({
    data: [
      {
        actorUserId: staff.id, actorEmail: staff.email, actorRole: "STAFF", action: "PAYMENT_RECORDED",
        entityType: "Payment", entityId: "seed-fatima-payment",
        summary: "Payment of £3,500 recorded for Fatima Khan (SMS-2026-0005), reference REF-9102",
        createdAt: daysFromNow(-24),
      },
      {
        actorUserId: staff.id, actorEmail: staff.email, actorRole: "STAFF", action: "RESULT_PUBLISHED",
        entityType: "Grade", entityId: "seed-zara-cs101-grade",
        summary: "Result published for Zara Ahmed (SMS-2026-0001) — Algorithms Coursework, grade 78 (Distinction)",
        createdAt: daysFromNow(-1),
      },
      {
        actorUserId: staff.id, actorEmail: staff.email, actorRole: "STAFF", action: "STATUS_CHANGED",
        entityType: "Student", entityId: daniel.id,
        summary: "Daniel Osei (SMS-2026-0002) status changed Deferred → Enrolled (Returned after deferral)",
        createdAt: daysFromNow(-25),
      },
    ],
  });

  console.log("Seed complete.");
  console.log(`  Staff login:   amina@staff.local / ${STAFF_PASSWORD}`);
  console.log(`  Student login: fatima@student.local (and every student) / ${STUDENT_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
