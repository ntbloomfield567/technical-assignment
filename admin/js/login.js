const form = document.getElementById('login-form');
const alertBox = document.getElementById('login-alert');
const loginButton = document.getElementById('login-button');

let csrfToken = '';

async function loadCsrf() {
  const response = await fetch('/api/admin/csrf', {
    credentials: 'same-origin'
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Security token could not be loaded');
  }
  csrfToken = data.csrfToken;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  alertBox.textContent = '';
  loginButton.disabled = true;
  loginButton.textContent = 'Signing in...';

  try {
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken
      },
      credentials: 'same-origin',
      body: JSON.stringify({
        username: document.getElementById('username').value,
        password: document.getElementById('password').value
      })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Login failed');
    }
    window.location.href = '/admin/index.html';
  } catch (error) {
    alertBox.textContent = error.message;
    loginButton.disabled = false;
    loginButton.textContent = 'Sign In';
  }
});

loadCsrf().catch(error => {
  alertBox.textContent = error.message;
});
