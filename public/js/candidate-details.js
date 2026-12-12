const form = document.getElementById('candidate-form');
const startButton = document.getElementById('start-button');
const formAlert = document.getElementById('form-alert');

function setError(name, message) {
  const input = document.getElementById(name);
  const error = document.getElementById(`${name}-error`);
  input.classList.toggle('invalid', Boolean(message));
  input.setAttribute('aria-invalid', Boolean(message).toString());
  error.textContent = message || '';
}

function validate() {
  const values = {
    name: document.getElementById('name').value.trim(),
    jobRole: document.getElementById('jobRole').value.trim(),
    jobExperience: document.getElementById('jobExperience').value
  };
  const errors = {};

  if (!values.name) errors.name = 'Name is required';
  if (!values.jobRole) errors.jobRole = 'Job role is required';
  if (!values.jobExperience) errors.jobExperience = 'Job experience is required';

  ['name', 'jobRole', 'jobExperience'].forEach(field => {
    setError(field, errors[field]);
  });
  return { valid: Object.keys(errors).length === 0, values };
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  formAlert.textContent = '';
  const validation = validate();
  if (!validation.valid) {
    formAlert.textContent = 'Please complete all three required fields.';
    return;
  }

  startButton.disabled = true;
  startButton.textContent = 'Starting assessment...';

  try {
    const response = await fetch('/api/candidate/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(validation.values)
    });
    const data = await response.json();
    if (!response.ok) {
      if (data.fields) {
        Object.entries(data.fields).forEach(([field, message]) => setError(field, message));
      }
      throw new Error(data.error || 'Unable to start the assessment');
    }
    window.location.href = '/exam.html';
  } catch (error) {
    formAlert.textContent = error.message;
    startButton.disabled = false;
    startButton.textContent = 'Start Test';
  }
});
