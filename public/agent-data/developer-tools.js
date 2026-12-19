const request = document.getElementById('sample-request');
const button = document.getElementById('copy-request');
const status = document.getElementById('copy-status');

if (request && button && status && navigator.clipboard?.writeText) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(request.textContent.trim());
      status.textContent = 'Request copied.';
    } catch {
      status.textContent = 'Copy unavailable. Select the request text to copy it.';
    }
  });
}
