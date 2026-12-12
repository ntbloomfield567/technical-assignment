const JOB_EXPERIENCES = [
  'Fresher',
  'Less than 1 year',
  '1-2 years',
  '3-5 years',
  '5-10 years',
  'More than 10 years'
];

function normalizeName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function normalizeJobRole(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function validateCandidateDetails(body) {
  const errors = {};
  const name = normalizeName(body.name);
  const jobRole = normalizeJobRole(body.jobRole);
  const jobExperience = String(body.jobExperience || '').trim();

  if (!name) {
    errors.name = 'Name is required';
  } else if (name.length > 120) {
    errors.name = 'Name must be 120 characters or fewer';
  }

  if (!jobRole) {
    errors.jobRole = 'Job role is required';
  } else if (jobRole.length > 120) {
    errors.jobRole = 'Job role must be 120 characters or fewer';
  }

  if (!JOB_EXPERIENCES.includes(jobExperience)) {
    errors.jobExperience = 'Select a valid job experience';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { name, jobRole, jobExperience }
  };
}

function validateAnswer(answer) {
  return answer &&
    Number.isInteger(Number(answer.questionId)) &&
    Number(answer.questionId) > 0 &&
    ['A', 'B', 'C', 'D'].includes(String(answer.selectedAnswer || '').toUpperCase());
}

module.exports = {
  JOB_EXPERIENCES,
  normalizeName,
  normalizeJobRole,
  validateCandidateDetails,
  validateAnswer
};
