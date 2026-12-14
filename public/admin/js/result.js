const candidateDetails = document.getElementById('candidate-details');
const sessionDetails = document.getElementById('session-details');
const resultDetails = document.getElementById('result-details');
const answerList = document.getElementById('answer-list');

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

async function fetchJson(url) {
  const response = await fetch(url, { credentials: 'same-origin' });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) {
      window.location.href = '/admin/login.html';
    }
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function renderAnswer(answer, index) {
  const item = document.createElement('article');
  item.className = 'answer-item';

  const heading = document.createElement('h3');
  heading.textContent = `Q${index + 1}. ${answer.question}`;
  item.appendChild(heading);

  const selected = document.createElement('p');
  selected.textContent = answer.selectedAnswer
    ? `Candidate answer: ${answer.selectedAnswer}. ${answer.options[answer.selectedAnswer.charCodeAt(0) - 65]}`
    : 'Candidate answer: Not answered';
  item.appendChild(selected);

  const correct = document.createElement('p');
  correct.className = 'correct';
  correct.textContent =
    `Correct answer: ${answer.correctAnswer}. ${answer.options[answer.correctAnswer.charCodeAt(0) - 65]}`;
  item.appendChild(correct);

  const status = document.createElement('p');
  status.className = answer.isCorrect ? 'correct' : 'incorrect';
  status.textContent = answer.isCorrect === null
    ? 'Not answered'
    : (answer.isCorrect ? 'Correct' : 'Incorrect');
  item.appendChild(status);

  if (answer.explanation) {
    const explanation = document.createElement('p');
    explanation.textContent = answer.explanation;
    item.appendChild(explanation);
  }

  return item;
}

async function initialize() {
  try {
    await fetchJson('/api/admin/me');
    const sessionId = new URLSearchParams(window.location.search).get('session');
    if (!sessionId) {
      throw new Error('Session id is missing');
    }
    const data = await fetchJson(`/api/admin/results/${sessionId}`);

    addDetail(candidateDetails, 'Name', data.candidate.name);
    addDetail(candidateDetails, 'Job Role', data.candidate.jobRole);
    addDetail(candidateDetails, 'Job Experience', data.candidate.jobExperience);

    addDetail(sessionDetails, 'Session ID', data.session.sessionId);
    addDetail(sessionDetails, 'Start Time', formatDate(data.session.startTime));
    addDetail(sessionDetails, 'Deadline', formatDate(data.session.deadline));
    addDetail(sessionDetails, 'Submitted At', formatDate(data.session.submittedAt));
    addDetail(sessionDetails, 'Time Taken', `${data.session.timeTakenSeconds} seconds`);
    addDetail(sessionDetails, 'Status', data.session.status);

    addDetail(resultDetails, 'Total Questions', data.result.totalQuestions);
    addDetail(resultDetails, 'Attempted Questions', data.result.attemptedQuestions);
    addDetail(resultDetails, 'Unattempted Questions', data.result.unattemptedQuestions);
    addDetail(resultDetails, 'Correct Answers', data.result.correctAnswers);
    addDetail(resultDetails, 'Incorrect Answers', data.result.incorrectAnswers);
    addDetail(resultDetails, 'Obtained Marks', `${data.result.obtainedMarks}/${data.result.totalMarks}`);
    addDetail(resultDetails, 'Percentage', `${Number(data.result.percentage).toFixed(1)}%`);

    data.answers.forEach((answer, index) => {
      answerList.appendChild(renderAnswer(answer, index));
    });
  } catch (error) {
    document.getElementById('result-title').textContent = error.message;
  }
}

document.getElementById('print-button').addEventListener('click', () => window.print());
initialize();
