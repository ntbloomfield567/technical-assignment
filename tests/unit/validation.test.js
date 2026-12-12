const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCandidateDetails, validateAnswer } = require('../../src/lib/validation');

test('candidate details require exactly the supported fields', () => {
  const valid = validateCandidateDetails({
    name: '  Test   Candidate ',
    jobRole: ' Electrical Technician ',
    jobExperience: '1-2 years',
    email: 'not-used@example.com'
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.value, {
    name: 'Test Candidate',
    jobRole: 'Electrical Technician',
    jobExperience: '1-2 years'
  });

  const invalid = validateCandidateDetails({
    name: '',
    jobRole: '',
    jobExperience: ''
  });
  assert.equal(invalid.valid, false);
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['jobExperience', 'jobRole', 'name']);
});

test('answer validation accepts only question ids and option letters', () => {
  assert.equal(validateAnswer({ questionId: 1, selectedAnswer: 'A' }), true);
  assert.equal(validateAnswer({ questionId: 0, selectedAnswer: 'A' }), false);
  assert.equal(validateAnswer({ questionId: 1, selectedAnswer: 'E' }), false);
});
