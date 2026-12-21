import { prisma } from "./db.js";

export interface DefaultSpotlightSeed {
  title: string;
  description: string;
  image: string;
  cashPrize: string | null;
  department: string;
  year: string;
  links: Array<{ label: string; url: string }>;
  studentNames: readonly string[];
  publishedAt: string;
}

export const DEPARTMENT_LINKEDIN_URL =
  "https://www.linkedin.com/company/department-of-cse-cybersecurity/";

// Curated from verified public LinkedIn posts of Department of CSE (Cybersecurity), SECE
// and associated student chapters (OWASP SECE & Sri Eshwar College of Engineering).
export const DEFAULT_DEPARTMENT_SPOTLIGHTS: readonly DefaultSpotlightSeed[] = [
  {
    title: "NIT Calicut Two-Month Cybersecurity Internship",
    description:
      "Ms. Raksheedha V K, Ms. Venisha S, and Ms. Amitha P (III Year, CSE Cybersecurity) completed a two-month research and operations internship at the National Institute of Technology (NIT), Calicut.\n\nDomains covered:\n- Ms. Raksheedha V K: Digital Forensics\n- Ms. Venisha S: Security Operations Centre (SOC)\n- Ms. Amitha P: Security Operations Centre (SOC)\n\nRecognized by the Department of CSE (Cybersecurity), Sri Eshwar College of Engineering for hands-on national institute exposure.",
    image: "/spotlights/nit-calicut-internship.jpg",
    cashPrize: "NIT Calicut",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7536059276105105408-6oLT",
      },
    ],
    studentNames: ["Raksheedha V K", "Venisha S", "Amitha P"],
    publishedAt: "2026-12-12T10:00:00.000Z",
  },
  {
    title: "Clover CTF v0.3: First Prize, Team 404MINDS",
    description:
      "Team 404MINDS from I Year CSE (Cybersecurity) won First Prize at Clover CTF v0.3 (0x11), organized by the Department of CSE (Cybersecurity) in association with OWASP Sri Eshwar and powered by the in-house Ciphera CTF platform.\n\nTeam members:\n- M Jogendra (I CYS)\n- Swetha R (I CYS)\n- Nithish G (I CYS)\n- Vishalini R N (I CYS)",
    image: "/spotlights/clover-ctf-first-404minds.jpg",
    cashPrize: "1st Prize",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7534928413984432128-WxWc",
      },
    ],
    studentNames: ["M Jogendra", "Swetha R", "Nithish G", "Vishalini R N"],
    publishedAt: "2026-12-09T12:00:00.000Z",
  },
  {
    title: "Clover CTF v0.3: Second Prize, Team SIEG",
    description:
      "Team SIEG secured Second Prize at Clover CTF v0.3 held on 01 December 2026 at Sri Eshwar College of Engineering.\n\nTeam members:\n- Adhithya V K (II CYS)\n- Abinesh M (II CSE-A)\n- Delphine Bapiyola J (II CSE-A)",
    image: "/spotlights/clover-ctf-second-sieg.jpg",
    cashPrize: "2nd Prize",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7534926215594516482-of59",
      },
    ],
    studentNames: ["Adhithya V K", "Abinesh M", "Delphine Bapiyola J"],
    publishedAt: "2026-12-09T11:30:00.000Z",
  },
  {
    title: "Clover CTF v0.3: Third Prize, Team Cipher-Nexus",
    description:
      "Team Cipher-Nexus from II Year CSE (Cybersecurity) claimed Third Prize at Clover CTF v0.3, competing on Ciphera against campus teams across cryptography, web exploitation, forensics, and reverse engineering.\n\nTeam members:\n- Glaxon Melwin A (II CYS)\n- Gavinayaa S (II CYS)\n- Sivani S (II CYS)",
    image: "/spotlights/clover-ctf-third-ciphernexus.jpg",
    cashPrize: "3rd Prize",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7534925084340387840-T6FF",
      },
    ],
    studentNames: ["Glaxon Melwin A", "Gavinayaa S", "Sivani S"],
    publishedAt: "2026-12-09T11:00:00.000Z",
  },
  {
    title: "Tamil Nadu Police Cyber Crime Station Internship",
    description:
      "Mr. Suryaganthan R and Mr. Aswin M S (III Year, CSE Cybersecurity) completed their practical internship at the Cyber Crime Police Station, Coimbatore District, Tamil Nadu Police.\n\nWorking alongside law enforcement provided direct exposure to cybercrime investigation workflows and digital evidence handling.",
    image: "/spotlights/tn-police-internship.jpg",
    cashPrize: "TN Police",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7535251941006880768-dleK",
      },
    ],
    studentNames: ["Suryaganthan R", "Aswin M S"],
    publishedAt: "2026-12-08T10:00:00.000Z",
  },
  {
    title: "Anthropic Claude Certified Developer: Sreejesh S",
    description:
      "Sreejesh S (III Year, CSE Cybersecurity) earned the Claude Certified Developer - Professional certification from Anthropic.\n\nRecognized by the Department of CSE (Cybersecurity) for technical depth across AI systems engineering and secure software development.",
    image: "/spotlights/anthropic-ccd-sreejesh.jpg",
    cashPrize: "Anthropic Certified",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7533398609673891840-OcIL",
      },
    ],
    studentNames: ["Sreejesh S"],
    publishedAt: "2026-12-07T09:00:00.000Z",
  },
  {
    title: "AWS Certified Cloud Practitioner Cohort (III CYS)",
    description:
      "Four III Year CSE (Cybersecurity) students earned the AWS Certified Cloud Practitioner credential, strengthening department readiness in cloud architecture and security foundations.\n\nCertified students:\n- Ms. Shabhika S (III CYS)\n- Ms. Pavithra M (III CYS)\n- Ms. V. Dharshini (III CYS)\n- Ms. B. Madhusree (III CYS)",
    image: "/spotlights/aws-cloud-practitioner.jpg",
    cashPrize: "AWS Certified",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7534229153122983937-Ek1o",
      },
    ],
    studentNames: ["Shabhika S", "Pavithra M", "V. Dharshini", "B. Madhusree"],
    publishedAt: "2026-12-06T10:00:00.000Z",
  },
  {
    title: "Security Analyst Internship at Infoziant",
    description:
      "Ms. Shabhika S (III Year, CSE Cybersecurity) completed her industry internship as a Security Analyst Intern at Infoziant, applying vulnerability assessment and security monitoring skills in a live industry environment.",
    image: "/spotlights/infoziant-internship.jpg",
    cashPrize: "Infoziant",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-activity-7535605597472296961-in9i",
      },
    ],
    studentNames: ["Shabhika S"],
    publishedAt: "2026-12-05T10:00:00.000Z",
  },
  {
    title: "Anthropic Claude Certified Architect: Aswin M S",
    description:
      "Aswin M S (III Year, CSE Cybersecurity) earned the Claude Certified Architect - Foundations certification from Anthropic, reflecting strong architectural skills across emerging AI platforms.",
    image: "/spotlights/anthropic-cca-aswin.jpg",
    cashPrize: "Anthropic Certified",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_teamcys-anthropic-claudecertifiedarchitect-activity-7533476249533415424-rDbZ",
      },
    ],
    studentNames: ["Aswin M S"],
    publishedAt: "2026-12-04T10:00:00.000Z",
  },
  {
    title: "All Department Faculty Earn NPTEL Elite Certifications",
    description:
      "Every faculty member of the Department of CSE (Cybersecurity) achieved Elite certification in NPTEL courses, reinforcing continuous learning and teaching quality across the department.\n\nMilestone guided by Dr. V.R. Azhaguramyaa (Former HoD), Dr. Sampath Kumar S (HoD), and Ms. Thirisha S (NPTEL Coordinator).",
    image: "/spotlights/faculty-nptel-elite.jpg",
    cashPrize: "NPTEL Elite",
    department: "CSE (Cybersecurity)",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_%F0%9D%97%96%F0%9D%97%B2%F0%9D%97%B9%F0%9D%97%B2%F0%9D%97%AF%F0%9D%97%BF%F0%9D%97%AE%F0%9D%98%81%F0%9D%97%B6%F0%9D%97%BB%F0%9D%97%B4-%F0%9D%98%81%F0%9D%97%B5%F0%9D%97%B2-%F0%9D%97%A1%F0%9D%97%A3%F0%9D%97%A7%F0%9D%97%98-activity-7529876906700161024-VBMZ",
      },
    ],
    studentNames: [],
    publishedAt: "2026-11-28T10:00:00.000Z",
  },
  {
    title: "Ciphera CTF 2027: 24-Hour Capture The Flag Hackathon",
    description:
      "Hosted by Sri Eshwar College of Engineering during Thiran 2027 (28 January 2027) with OWASP and WiCyS as Knowledge Partners.\n\nPrize pool:\n- First Prize: ₹20,000\n- Second Prize: ₹10,000\n- Third Prize: ₹5,000\n\nA 24-hour ethical hacking and security competition bringing together participants across web exploitation, cryptography, forensics, and reverse engineering.",
    image: "/spotlights/ciphera-ctf-2027.jpg",
    cashPrize: "₹35,000 Pool",
    department: "OWASP SECE",
    year: "2027",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/srieshwar_ciphera-ctf-2027-the-ultimate-cyber-activity-7535655077550833664-1wP_",
      },
      {
        label: "Thiran Portal",
        url: "https://thiran.sece.ac.in",
      },
    ],
    studentNames: [],
    publishedAt: "2026-12-03T10:00:00.000Z",
  },
  {
    title: "Clover CTF v0.3 // 0x11 Launch on Ciphera",
    description:
      "Organized by the Department of CSE (Cybersecurity), SECE in association with the OWASP Sri Eshwar College of Engineering Chapter. Students kicked off the challenge at 3:33 AM on Ciphera, SECE's in-house CTF platform, testing real-world problem solving under pressure.",
    image: "/spotlights/clover-ctf-launch.jpg",
    cashPrize: "In-House CTF",
    department: "OWASP SECE",
    year: "2026",
    links: [
      {
        label: "LinkedIn Post",
        url: "https://www.linkedin.com/posts/srieshwar_cloverctf-owasp-owaspsece-activity-7532564734685061120-Objf",
      },
    ],
    studentNames: [],
    publishedAt: "2026-12-01T03:33:00.000Z",
  },
  {
    title: "OWASP Sri Eshwar Student Chapter Officially Approved",
    description:
      "The OWASP Sri Eshwar College of Engineering - Coimbatore Chapter received official approval from the OWASP Foundation, connecting students directly to the global application security and open-source community.\n\nChapter Leadership Team:\n- Dr. Sampath Kumar S (HoD, CSE Cybersecurity)\n- Ms. Suchithra B (Assistant Professor, CSE Cybersecurity)\n- Mr. Jerush Dannerson V C (II Year CYS)\n- Mr. Raghav R (I Year CYS)\n\nThe chapter is also hosting the OWASP Sri Eshwar Chapter Meetup 2027 with an open call for security speakers and researchers.",
    image: "/spotlights/owasp-sece-meetup.png",
    cashPrize: "OWASP Chapter",
    department: "OWASP SECE",
    year: "2026",
    links: [
      {
        label: "Chapter Approval Post",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_owasp-sri-eshwar-college-of-engineering-activity-7526883725993992192-n-vV",
      },
      {
        label: "2027 Meetup CFP",
        url: "https://www.linkedin.com/posts/department-of-cse-cybersecurity_owasp-sri-eshwar-chapter-meetup-2027-call-activity-7531572010133655552-sk0T",
      },
    ],
    studentNames: ["Jerush Dannerson V C", "Raghav R"],
    publishedAt: "2026-11-20T10:00:00.000Z",
  },
];

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Seeds the 13 curated department LinkedIn spotlights once when the Spotlight table is empty.
 * Uses a Postgres transaction-scoped advisory lock via $executeRaw (void return)
 * so concurrent first requests cannot insert duplicates.
 * Skipped in NODE_ENV=test unless explicitly forced.
 */
export async function ensureDefaultSpotlightsSeeded(options?: {
  force?: boolean;
}): Promise<void> {
  if (!options?.force && process.env.NODE_ENV === "test") return;

  const existingCount = await prisma.spotlight.count();
  if (existingCount > 0) return;

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('seed:default_spotlights'))`;
    const countInsideLock = await tx.spotlight.count();
    if (countInsideLock > 0) return;

    const author =
      (await tx.user.findFirst({
        where: { role: { in: ["IAM", "TEACHER"] } },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      })) ??
      (await tx.user.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      }));

    if (!author) return;

    const students = await tx.user.findMany({
      where: { role: "STUDENT" },
      select: { id: true, name: true },
    });
    const studentByNormName = new Map<string, string>();
    for (const s of students) {
      studentByNormName.set(normalizeName(s.name), s.id);
    }

    for (const item of DEFAULT_DEPARTMENT_SPOTLIGHTS) {
      const matchedIds = Array.from(
        new Set(
          item.studentNames
            .map((name) => studentByNormName.get(normalizeName(name)))
            .filter((id): id is string => Boolean(id))
        )
      );

      await tx.spotlight.create({
        data: {
          title: item.title,
          description: item.description,
          image: item.image,
          cashPrize: item.cashPrize,
          department: item.department,
          year: item.year,
          links: item.links,
          authorId: author.id,
          createdAt: new Date(item.publishedAt),
          ...(matchedIds.length > 0
            ? { taggedStudents: { connect: matchedIds.map((id) => ({ id })) } }
            : {}),
        },
      });
    }
  });
}
