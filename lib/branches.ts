import { sql } from '@/lib/db';

export interface CourseOption {
  faculty: string;
  course: string;
  branches: string[];
}

export const COURSE_CATALOG: CourseOption[] = [
  // Engineering & Technology
  {
    faculty: 'Engineering & Technology',
    course: 'B.Tech (4 Years)',
    branches: [
      'Computer Engineering',
      'Information Technology (IT)',
      'Chemical Engineering',
      'Civil Engineering',
      'Electronics & Communication Engineering',
      'Instrumentation & Control Engineering',
      'Mechanical Engineering',
      'Other',
    ],
  },
  {
    faculty: 'Engineering & Technology',
    course: 'M.Tech (2 Years)',
    branches: [
      'Computer Engineering',
      'Mechanical Engineering',
      'Chemical Engineering',
      'Electronics & Communication',
      'Geotechnical Engineering',
      'Structural Engineering',
      'Other',
    ],
  },
  {
    faculty: 'Engineering & Technology',
    course: 'Diploma',
    branches: ['Chemical Engineering', 'Other'],
  },
  {
    faculty: 'Engineering & Technology',
    course: 'Ph.D. (Engineering)',
    branches: [
      'Computer Engineering',
      'Information Technology (IT)',
      'Chemical Engineering',
      'Civil Engineering',
      'Electronics & Communication Engineering',
      'Instrumentation & Control Engineering',
      'Mechanical Engineering',
      'Other',
    ],
  },
  // Management & Information Science
  {
    faculty: 'Management & Information Science',
    course: 'BCA',
    branches: ['Computer Applications', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'BBA',
    branches: ['Business Administration', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'BBA (Hotel Management)',
    branches: ['Hotel Management', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'MBA',
    branches: ['General Management', 'Executive / Customised Management', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'MCA',
    branches: ['Computer Applications', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'Ph.D. (Management)',
    branches: ['Management', 'Other'],
  },
  // Pharmacy
  {
    faculty: 'Pharmacy',
    course: 'B.Pharm',
    branches: ['Pharmaceutical Sciences', 'Other'],
  },
  {
    faculty: 'Pharmacy',
    course: 'M.Pharm',
    branches: ['Pharmaceutical Sciences', 'Other'],
  },
  {
    faculty: 'Pharmacy',
    course: 'Ph.D. (Pharmaceutical Sciences)',
    branches: ['Pharmaceutical Sciences', 'Other'],
  },
  // Dental & Medical Sciences
  {
    faculty: 'Dental & Medical Sciences',
    course: 'BDS',
    branches: ['Dental Surgery', 'Other'],
  },
  {
    faculty: 'Dental & Medical Sciences',
    course: 'MDS',
    branches: ['Clinical Specializations', 'Other'],
  },
  {
    faculty: 'Dental & Medical Sciences',
    course: 'MBBS',
    branches: ['Medicine & Surgery', 'Other'],
  },
  {
    faculty: 'Dental & Medical Sciences',
    course: 'MD/MS',
    branches: [
      'General Medicine',
      'Anaesthesiology',
      'General Surgery',
      'Other',
    ],
  },
  // Other
  {
    faculty: 'Other',
    course: 'Other',
    branches: ['Other'],
  },
];

export const FACULTY_NAMES = [
  'Engineering & Technology',
  'Management & Information Science',
  'Pharmacy',
  'Dental & Medical Sciences',
  'Other',
] as const;

export const YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Other',
] as const;

export const OTHER_YEAR_NUMBERS = [1, 2, 3, 4, 5, 6] as const;

export const REFERRAL_OPTIONS = [
  'Friend or Classmate',
  'College WhatsApp / Discord Group',
  'Instagram / Social Media',
  'Google Search',
  'YouTube',
  'Other',
] as const;

export function getBranchesForCourse(courseName: string): string[] {
  const found = COURSE_CATALOG.find((c) => c.course === courseName);
  return found ? found.branches : ['Other'];
}

/**
 * Inserts a subject into its corresponding department table using strict
 * parameterized queries (no dynamic table name interpolation).
 */
export async function insertSubjectIntoDepartmentTable(params: {
  course: string;
  branch: string;
  subjectId: string;
  semesterId: string;
  userId: string;
  name: string;
  hasLecture: boolean;
  hasLab: boolean;
}) {
  const {
    course,
    branch,
    subjectId,
    semesterId,
    userId,
    name,
    hasLecture,
    hasLab,
  } = params;

  switch (branch) {
    case 'Computer Engineering':
      await sql`
        INSERT INTO subjects_computer_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Information Technology (IT)':
    case 'Information Technology':
      await sql`
        INSERT INTO subjects_information_technology (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Chemical Engineering':
      await sql`
        INSERT INTO subjects_chemical_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Civil Engineering':
      await sql`
        INSERT INTO subjects_civil_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Electronics & Communication Engineering':
    case 'Electronics & Communication':
      await sql`
        INSERT INTO subjects_electronics_communication (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Instrumentation & Control Engineering':
      await sql`
        INSERT INTO subjects_instrumentation_control (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Mechanical Engineering':
      await sql`
        INSERT INTO subjects_mechanical_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Geotechnical Engineering':
      await sql`
        INSERT INTO subjects_geotechnical_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Structural Engineering':
      await sql`
        INSERT INTO subjects_structural_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Computer Applications':
    case 'Business Administration':
    case 'Hotel Management':
    case 'General Management':
    case 'Executive / Customised Management':
    case 'Management':
      await sql`
        INSERT INTO subjects_management_info_science (subject_id, semester_id, user_id, course, branch, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${branch}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Pharmaceutical Sciences':
      await sql`
        INSERT INTO subjects_pharmacy (subject_id, semester_id, user_id, course, branch, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${branch}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Dental Surgery':
    case 'Clinical Specializations':
    case 'Medicine & Surgery':
    case 'General Medicine':
    case 'Anaesthesiology':
    case 'General Surgery':
      await sql`
        INSERT INTO subjects_dental_medical (subject_id, semester_id, user_id, course, branch, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${branch}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    default:
      await sql`
        INSERT INTO subjects_other (subject_id, semester_id, user_id, course, department_name, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${branch}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
  }
}
