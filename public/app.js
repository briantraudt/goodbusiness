const contactForm = document.querySelector('#contact-form');
const formNote = document.querySelector('.form-note');
const submitButton = contactForm?.querySelector('button[type="submit"]');
const fallback = 'That didn’t send. Please email info@goodbusinesshq.com.';

contactForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  const data = Object.fromEntries(new FormData(contactForm));
  const label = submitButton.querySelector('span');
  const original = label.textContent;
  submitButton.disabled = true;
  label.textContent = 'Sending…';
  formNote.textContent = '';
  try {
    const response = await fetch(contactForm.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) {
      formNote.textContent = result.error || fallback;
      return;
    }
    contactForm.reset();
    const confirmation = document.querySelector('#confirmation-template').content.cloneNode(true);
    const heading = confirmation.querySelector('h1');
    document.querySelector('.contact-page').replaceChildren(confirmation);
    document.title = 'Thank you! | Good Business';
    heading.focus();
  } catch {
    formNote.textContent = fallback;
  } finally {
    label.textContent = original;
    submitButton.disabled = false;
  }
});
