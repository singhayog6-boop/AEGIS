const API_KEY = 'sk-live-ABCDEFGHIJKLMNOPQRSTUVWX';

document.getElementById('waitlist').addEventListener('submit', (event) => {
  event.preventDefault();
  console.log('signup', document.getElementById('email').value);
});
