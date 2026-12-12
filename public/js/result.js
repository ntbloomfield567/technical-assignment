const candidateDetails = document.getElementById('candidate-details');
const resultDetails = document.getElementById('result-details');
const reviewList = document.getElementById('review-list');
const printButton = document.getElementById('print-button');

function addDetail(container, label, value) {
  const term = document.createElement('dt');
  term.textContent = label;
  const description = document.createElement('dd');
  description.textContent = value;
  container.append(term, description);
}

function formatDate(value) {
  return new Date(value).toLocaleString();
}

function createReviewItem(answer, index) {
  const item = document.createElement('article');
  item.className = 'review-item';

  const heading = document.createElement('h3');
  const number = document.createElement('span');
  number.className = 'question-number';
  number.textContent = `Q${index + 1}. `;
  heading.append(number, document.createTextNode(answer.question));
  item.appendChild(heading);

  const yourAnswer = document.createElement('p');
  yourAnswer.className = 'answer-line';
  yourAnswer.textContent = answer.selectedAnswer
    ? `Your answer: ${answer.selectedAnswer}. ${answer.options[answer.selectedAnswer.charCodeAt(0) - 65]}`
    : 'Your answer: Not answered';
  item.appendChild(yourAnswer);

  const correctAnswer = document.createElement('p');
  correctAnswer.className = 'answer-line correct';
  correctAnswer.textContent =
    `Correct answer: ${answer.correctAnswer}. ${answer.options[answer.correctAnswer.charCodeAt(0) - 65]}`;
  item.appendChild(correctAnswer);

  const status = document.createElement('p');
  const isCorrect = answer.selectedAnswer === answer.correctAnswer;
  status.className = `answer-line ${answer.selectedAnswer ? (isCorrect ? 'correct' : 'incorrect') : 'incorrect'}`;
  status.textContent = answer.selectedAnswer
    ? (isCorrect ? 'Correct' : 'Incorrect')
    : 'Not answered';
  item.appendChild(status);

  if (answer.explanation) {
    const explanation = document.createElement('p');
    explanation.className = 'answer-line';
    explanation.textContent = answer.explanation;
    item.appendChild(explanation);
  }

  return item;
}

async function initialize() {
  try {
    const response = await fetch('/api/candidate/result', {
      credentials: 'same-origin'
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 409 || response.status === 401) {
        window.location.href = '/';
        return;
      }
      throw new Error(data.error || 'Result could not be loaded');
    }

    document.getElementById('score').textContent =
      `${data.result.obtainedMarks} / ${data.result.totalMarks}`;
    document.getElementById('percentage').textContent =
      `${Number(data.result.percentage).toFixed(0)}%`;
    document.getElementById('result-status').textContent =
      data.result.submissionStatus === 'expired' ? 'Submitted automatically at deadline' : 'Submitted';

    addDetail(candidateDetails, 'Name', data.candidate.name);
    addDetail(candidateDetails, 'Job Role', data.candidate.jobRole);
    addDetail(candidateDetails, 'Job Experience', data.candidate.jobExperience);

    addDetail(resultDetails, 'Total Questions', data.result.totalQuestions);
    addDetail(resultDetails, 'Attempted Questions', data.result.attemptedQuestions);
    addDetail(resultDetails, 'Unattempted Questions', data.result.unattemptedQuestions);
    addDetail(resultDetails, 'Correct Answers', data.result.correctAnswers);
    addDetail(resultDetails, 'Incorrect Answers', data.result.incorrectAnswers);
    addDetail(resultDetails, 'Submission Date', formatDate(data.result.submittedAt));

    data.answers.forEach((answer, index) => {
      reviewList.appendChild(createReviewItem(answer, index));
    });
  } catch (error) {
    document.getElementById('result-title').textContent = error.message;
  }
}

printButton.addEventListener('click', () => window.print());
initialize();
