const contactForm = document.querySelector('#contact-form');
const formNote = document.querySelector('.form-note');
const submitButton = contactForm?.querySelector('button[type="submit"]');
const fallback = 'That didn’t send. Please email info@goodbusinesshq.com.';
const industries = new Map([
  ['energy', 'Energy'],
  ['construction', 'Construction'],
  ['government-public-records', 'Government & Public Records'],
  ['commercial-real-estate', 'Commercial Real Estate'],
  ['public-health-safety', 'Public Health & Safety'],
  ['environment', 'Environment'],
]);
const industry = industries.get(new URLSearchParams(location.search).get('industry'));
const messageInput = contactForm?.querySelector('textarea[name="message"]');
const industryContext = industry ? `Industry: ${industry}\n\n` : '';
if (industry && messageInput) {
  const label = document.querySelector('#request-industry');
  label.textContent = `Agent Data / ${industry}`;
  label.hidden = false;
  messageInput.maxLength -= industryContext.length;
  messageInput.placeholder = `What ${industry.toLowerCase()} dataset, geography, or use case do you have in mind?`;
}

contactForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  const data = Object.fromEntries(new FormData(contactForm));
  if (industryContext && data.message.trim()) data.message = industryContext + data.message;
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
