const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadQuestions() {
  const sourcePath = path.resolve(__dirname, '../../questions.js');
  const source = fs.readFileSync(sourcePath, 'utf8');
  const context = { window: {} };
  vm.runInNewContext(source, context, { filename: sourcePath });

  const questions = context.window.ASSESSMENT_QUESTIONS;
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error('questions.js did not define a non-empty ASSESSMENT_QUESTIONS array');
  }

  return questions.map((question, index) => {
    if (!question || typeof question.question !== 'string') {
      throw new Error(`Invalid question at index ${index}`);
    }
    if (!Array.isArray(question.options) || question.options.length !== 4) {
      throw new Error(`Question ${index + 1} must have exactly four options`);
    }
    if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer > 3) {
      throw new Error(`Question ${index + 1} has an invalid answer index`);
    }

    return {
      question: question.question,
      options: question.options.slice(),
      answer: question.answer,
      explanation: typeof question.explanation === 'string' ? question.explanation : ''
    };
  });
}

module.exports = { loadQuestions };
