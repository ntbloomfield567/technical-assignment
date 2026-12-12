const questionsHost = document.getElementById('questions');
const timerDisplay = document.getElementById('timer');
const timerCard = document.getElementById('timer-card');
const progressCount = document.getElementById('progress-count');
const progressBar = document.getElementById('progress-bar');
const answeredCount = document.getElementById('answered-count');
const unansweredCount = document.getElementById('unanswered-count');
const saveStatus = document.getElementById('save-status');
const examAlert = document.getElementById('exam-alert');
const submitButton = document.getElementById('submit-button');
const submitModal = document.getElementById('submit-modal');
const submitModalCopy = document.getElementById('submit-modal-copy');
const cancelSubmit = document.getElementById('cancel-submit');
const confirmSubmit = document.getElementById('confirm-submit');

let questions = [];
let answers = new Map();
let deadlineMs = 0;
let serverOffsetMs = 0;
let countdownId = null;
let submitted = false;
let submitting = false;

function formatTime(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getServerNow() {
  return Date.now() + serverOffsetMs;
}

function updateTimer() {
  const remaining = deadlineMs - getServerNow();
  timerDisplay.textContent = formatTime(remaining);
  timerCard.classList.toggle('warning', remaining <= 5 * 60 * 1000);

  if (remaining <= 0 && !submitted) {
    clearInterval(countdownId);
    submitAssessment(true);
  }
}

function updateProgress() {
  const answered = answers.size;
  const unanswered = questions.length - answered;
  progressCount.textContent = `${answered} of ${questions.length} answered`;
  answeredCount.textContent = answered;
  unansweredCount.textContent = unanswered;
  progressBar.style.width = `${questions.length ? (answered / questions.length) * 100 : 0}%`;
}

function createQuestionCard(question, index) {
  const card = document.createElement('article');
  card.className = 'question-card';

  const heading = document.createElement('h3');
  const number = document.createElement('span');
  number.className = 'question-number';
  number.textContent = `Q${index + 1}. `;
  heading.append(number, document.createTextNode(question.question));
  card.appendChild(heading);

  question.options.forEach((option, optionIndex) => {
    const label = document.createElement('label');
    label.className = 'option-label';

    const input = document.createElement('input');
    input.type = 'radio';
    input.name = `question-${question.id}`;
    input.value = String.fromCharCode(65 + optionIndex);
    input.checked = answers.get(question.id) === input.value;
    input.addEventListener('change', () => {
      answers.set(question.id, input.value);
      updateProgress();
      saveAnswer(question.id, input.value);
    });

    const optionText = document.createElement('span');
    optionText.textContent = `${String.fromCharCode(65 + optionIndex)}. ${option}`;
    label.append(input, optionText);
    card.appendChild(label);
  });

  return card;
}

async function saveAnswer(questionId, selectedAnswer) {
  saveStatus.textContent = 'Saving answer...';
  try {
    const response = await fetch('/api/candidate/answers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        answers: [{ questionId, selectedAnswer }]
      })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Answer could not be saved');
    }
    saveStatus.textContent = 'Answer saved';
  } catch (error) {
    saveStatus.textContent = 'Save failed';
    examAlert.textContent = error.message;
  }
}

function collectAnswers() {
  return [...answers.entries()].map(([questionId, selectedAnswer]) => ({
    questionId,
    selectedAnswer
  }));
}

async function submitAssessment(autoSubmit) {
  if (submitted || submitting) return;
  submitting = true;
  submitButton.disabled = true;
  submitModal.classList.add('hidden');

  try {
    const response = await fetch('/api/candidate/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ answers: collectAnswers(), autoSubmit })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Assessment could not be submitted');
    }
    submitted = true;
    clearInterval(countdownId);
    window.location.href = '/result.html';
  } catch (error) {
    submitting = false;
    submitButton.disabled = false;
    examAlert.textContent = error.message;
  }
}

function openSubmitModal() {
  const unanswered = questions.length - answers.size;
  submitModalCopy.textContent = unanswered === 0
    ? 'You have answered every question. Submit your assessment now?'
    : `You have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}. Submit anyway?`;
  submitModal.classList.remove('hidden');
}

cancelSubmit.addEventListener('click', () => submitModal.classList.add('hidden'));
confirmSubmit.addEventListener('click', () => submitAssessment(false));
submitButton.addEventListener('click', openSubmitModal);

async function initialize() {
  try {
    const response = await fetch('/api/candidate/session', {
      credentials: 'same-origin'
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 401) {
        window.location.href = '/';
        return;
      }
      throw new Error(data.error || 'Assessment session could not be loaded');
    }

    if (data.status !== 'in_progress') {
      window.location.href = '/result.html';
      return;
    }

    questions = data.questions;
    data.answers.forEach(answer => {
      answers.set(answer.questionId, answer.selectedAnswer);
    });
    deadlineMs = Date.parse(data.deadline);
    serverOffsetMs = Date.parse(data.serverTime) - Date.now();

    questions.forEach((question, index) => {
      questionsHost.appendChild(createQuestionCard(question, index));
    });
    updateProgress();
    saveStatus.textContent = 'Assessment ready';
    updateTimer();
    countdownId = setInterval(updateTimer, 250);
  } catch (error) {
    examAlert.textContent = error.message;
    saveStatus.textContent = 'Unable to load';
  }
}

initialize();
