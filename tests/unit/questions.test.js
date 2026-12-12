const test = require('node:test');
const assert = require('node:assert/strict');
const { loadQuestions } = require('../../src/lib/questions');

test('existing question data remains complete and valid', () => {
  const questions = loadQuestions();
  assert.equal(questions.length, 30);

  questions.forEach((question, index) => {
    assert.equal(typeof question.question, 'string');
    assert.equal(question.options.length, 4);
    assert.equal(question.options.every(option => typeof option === 'string'), true);
    assert.equal(Number.isInteger(question.answer), true);
    assert.ok(question.answer >= 0 && question.answer <= 3);
    assert.equal(typeof question.explanation, 'string');
    assert.equal(question.explanation.length > 0, true, `Question ${index + 1} lacks explanation`);
  });

  const unique = new Set(questions.map(question => question.question));
  assert.equal(unique.size, questions.length);
});
