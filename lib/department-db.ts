import { sql } from '@/lib/db';

/**
 * Inserts a subject into its corresponding department table using strict
 * parameterized queries (no dynamic table name interpolation).
 * Server-only module.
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
    case 'Computer Engineering (CE)':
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
    case 'Chemical Engineering (CH)':
    case 'Chemical Engineering':
      await sql`
        INSERT INTO subjects_chemical_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Civil Engineering (CL)':
    case 'Civil Engineering':
      await sql`
        INSERT INTO subjects_civil_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Electronics & Communication Engineering (EC)':
    case 'Electronics & Communication (EC)':
    case 'Electronics & Communication Engineering':
    case 'Electronics & Communication':
      await sql`
        INSERT INTO subjects_electronics_communication (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Instrumentation & Control Engineering (IC)':
    case 'Instrumentation & Control Engineering':
      await sql`
        INSERT INTO subjects_instrumentation_control (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Mechanical Engineering (ME)':
    case 'Mechanical Engineering':
      await sql`
        INSERT INTO subjects_mechanical_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Geotechnical Engineering (GE)':
    case 'Geotechnical Engineering':
      await sql`
        INSERT INTO subjects_geotechnical_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Structural Engineering (SE)':
    case 'Structural Engineering':
      await sql`
        INSERT INTO subjects_structural_engineering (subject_id, semester_id, user_id, course, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Computer Applications (CA)':
    case 'Business Administration (BA)':
    case 'Hotel Management (HM)':
    case 'General Management (GM)':
    case 'Executive / Customised Management (EM)':
    case 'Management (MGMT)':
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
    case 'Pharmaceutical Sciences (PS)':
    case 'Pharmaceutical Sciences':
      await sql`
        INSERT INTO subjects_pharmacy (subject_id, semester_id, user_id, course, branch, name, has_lecture, has_lab)
        VALUES (${subjectId}, ${semesterId}, ${userId}, ${course}, ${branch}, ${name}, ${hasLecture}, ${hasLab})
      `;
      break;
    case 'Dental Surgery (DS)':
    case 'Clinical Specializations (MDS)':
    case 'Medicine & Surgery (MBBS)':
    case 'General Medicine (GM)':
    case 'Anaesthesiology (AN)':
    case 'General Surgery (GS)':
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
