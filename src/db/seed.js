const { loadQuestions } = require('../lib/questions');

function answerLetter(index) {
  return String.fromCharCode(65 + index);
}

async function seedQuestions(database) {
  const questions = loadQuestions();

  for (const question of questions) {
    const params = [
      question.question,
      question.options[0],
      question.options[1],
      question.options[2],
      question.options[3],
      answerLetter(question.answer),
      question.explanation
    ];

    if (database.dialect === 'mysql') {
      await database.query(
        `INSERT INTO questions
          (question_text, option_a, option_b, option_c, option_d, correct_answer, explanation)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
          option_a = VALUES(option_a),
          option_b = VALUES(option_b),
          option_c = VALUES(option_c),
          option_d = VALUES(option_d),
          correct_answer = VALUES(correct_answer),
          explanation = VALUES(explanation)`,
        params
      );
    } else {
      await database.query(
        `INSERT INTO questions
          (question_text, option_a, option_b, option_c, option_d, correct_answer, explanation)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(question_text) DO UPDATE SET
          option_a = excluded.option_a,
          option_b = excluded.option_b,
          option_c = excluded.option_c,
          option_d = excluded.option_d,
          correct_answer = excluded.correct_answer,
          explanation = excluded.explanation`,
        params
      );
    }
  }

  return questions.length;
}

module.exports = { seedQuestions };
