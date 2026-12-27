// Shared domain constants for ScholarGuide AI

export const DOCUMENT_CHECKLIST = [
  { id: 'income', name: 'Income certificate', detail: 'Recent certificate issued by the competent authority.' },
  { id: 'domicile', name: 'Domicile certificate', detail: 'Proof of state residence, if required by the scheme.' },
  { id: 'marks', name: 'Academic marksheet', detail: 'Latest qualifying examination marksheet.' },
  { id: 'enroll', name: 'College bonafide / admission proof', detail: 'Proof of current admission or enrolment.' },
  { id: 'bank', name: 'Bank account details', detail: "Passbook or verified account details in the student's name." },
  { id: 'id', name: 'Identity proof', detail: 'A valid identity document as required by the provider.' },
  { id: 'photo', name: 'Recent passport-size photograph', detail: 'A clear digital photograph.' }
];

export const APP_STATUSES = [
  'Planning',
  'In progress',
  'Submitted',
  'Under review',
  'Selected',
  'Not selected'
];

export const SCHOLARSHIP_TYPES = ['Government', 'Private', 'International'];

export const EDUCATION_LEVELS = ['Undergraduate', 'Postgraduate', 'Class 11-12', 'Diploma'];

export const ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Final Year'];

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan',
  'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other'
];

export const STUDENT_CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'];

export const PROFILE_COMPLETION_FIELDS = [
  'full_name',
  'email',
  'phone',
  'date_of_birth',
  'college',
  'education_level',
  'current_year',
  'stream',
  'state',
  'city',
  'category',
  'annual_family_income',
  'academic_marks'
];
