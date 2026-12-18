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
      'Computer Engineering (CE)',
      'Information Technology (IT)',
      'Chemical Engineering (CH)',
      'Civil Engineering (CL)',
      'Electronics & Communication Engineering (EC)',
      'Instrumentation & Control Engineering (IC)',
      'Mechanical Engineering (ME)',
      'Other',
    ],
  },
  {
    faculty: 'Engineering & Technology',
    course: 'M.Tech (2 Years)',
    branches: [
      'Computer Engineering (CE)',
      'Mechanical Engineering (ME)',
      'Chemical Engineering (CH)',
      'Electronics & Communication (EC)',
      'Geotechnical Engineering (GE)',
      'Structural Engineering (SE)',
      'Other',
    ],
  },
  {
    faculty: 'Engineering & Technology',
    course: 'Diploma',
    branches: ['Chemical Engineering (CH)', 'Other'],
  },
  {
    faculty: 'Engineering & Technology',
    course: 'Ph.D. (Engineering)',
    branches: [
      'Computer Engineering (CE)',
      'Information Technology (IT)',
      'Chemical Engineering (CH)',
      'Civil Engineering (CL)',
      'Electronics & Communication Engineering (EC)',
      'Instrumentation & Control Engineering (IC)',
      'Mechanical Engineering (ME)',
      'Other',
    ],
  },
  // Management & Information Science
  {
    faculty: 'Management & Information Science',
    course: 'BCA',
    branches: ['Computer Applications (CA)', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'BBA',
    branches: ['Business Administration (BA)', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'BBA (Hotel Management)',
    branches: ['Hotel Management (HM)', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'MBA',
    branches: [
      'General Management (GM)',
      'Executive / Customised Management (EM)',
      'Other',
    ],
  },
  {
    faculty: 'Management & Information Science',
    course: 'MCA',
    branches: ['Computer Applications (CA)', 'Other'],
  },
  {
    faculty: 'Management & Information Science',
    course: 'Ph.D. (Management)',
    branches: ['Management (MGMT)', 'Other'],
  },
  // Pharmacy
  {
    faculty: 'Pharmacy',
    course: 'B.Pharm',
    branches: ['Pharmaceutical Sciences (PS)', 'Other'],
  },
  {
    faculty: 'Pharmacy',
    course: 'M.Pharm',
    branches: ['Pharmaceutical Sciences (PS)', 'Other'],
  },
  {
    faculty: 'Pharmacy',
    course: 'Ph.D. (Pharmaceutical Sciences)',
    branches: ['Pharmaceutical Sciences (PS)', 'Other'],
  },
  // Dental & Medical Sciences
  {
    faculty: 'Dental & Medical Sciences',
    course: 'BDS',
    branches: ['Dental Surgery (DS)', 'Other'],
  },
  {
    faculty: 'Dental & Medical Sciences',
    course: 'MDS',
    branches: ['Clinical Specializations (MDS)', 'Other'],
  },
  {
    faculty: 'Dental & Medical Sciences',
    course: 'MBBS',
    branches: ['Medicine & Surgery (MBBS)', 'Other'],
  },
  {
    faculty: 'Dental & Medical Sciences',
    course: 'MD/MS',
    branches: [
      'General Medicine (GM)',
      'Anaesthesiology (AN)',
      'General Surgery (GS)',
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
