const dialog = document.querySelector("#build-dialog");
const opener = document.querySelector(".build-link");
const form = document.querySelector("#intake");
const flow = document.querySelector("#flow");
const steps = [...form.querySelectorAll(".step")];
const idea = form.elements.idea;
const ideaNext = steps[0].querySelector("[data-next]");
const timingNext = steps[1].querySelector("[data-next]");
const stepCount = document.querySelector("#step-count");
const error = document.querySelector("#error");
const submit = document.querySelector("#submit");
const confirmation = document.querySelector("#confirmation");
let current = 0;
let busy = false;
let requestId = crypto.randomUUID();
let lastPayload = "";

let completed = false;

function openDialog() {
  if (dialog.open) return;
  if (completed) {
    completed = false;
    current = 0;
    lastPayload = "";
    requestId = crypto.randomUUID();
    error.hidden = true;
    steps.forEach(clearValidation);
    flow.hidden = false;
    confirmation.hidden = true;
  }
  dialog.showModal();
  showStep(current);
}

opener.addEventListener("click", event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openDialog();
});
dialog.addEventListener("click", event => {
  if (event.target.closest("[data-close]") && !busy) dialog.close();
});
dialog.addEventListener("cancel", event => {
  if (busy) event.preventDefault();
});
dialog.addEventListener("close", () => {
  if (location.hash === "#build") history.replaceState(null, "", location.pathname + location.search);
  opener.focus({ preventScroll: true });
});
window.addEventListener("hashchange", () => {
  if (location.hash === "#build") openDialog();
});
if (location.hash === "#build") openDialog();

function syncNextButtons() {
  ideaNext.disabled = busy || !idea.value.trim();
  timingNext.disabled = busy || !form.querySelector('[name="timing"]:checked');
}

function showStep(index) {
  current = index;
  syncNextButtons();
  stepCount.textContent = `Step ${index + 1} of ${steps.length}`;
  steps.forEach((step, i) => { step.hidden = i !== index; });
  steps[index].querySelector("h2").focus({ preventScroll: true });
  dialog.scrollTop = 0;
}

function clearValidation(step) {
  const message = step.querySelector(".field-error");
  if (message) { message.hidden = true; message.textContent = ""; }
  for (const field of step.querySelectorAll("[aria-invalid]")) {
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  }
}

function validate(index) {
  const step = steps[index];
  clearValidation(step);
  for (const field of step.querySelectorAll("input, select, textarea")) {
    field.setCustomValidity("");
    let message = "";
    if (field.name === "idea" && !field.value.trim()) {
      if (current !== index) showStep(index);
      field.focus();
      return false;
    } else if (field.name === "timing" && !form.querySelector('[name="timing"]:checked')) {
      if (current !== index) showStep(index);
      field.focus();
      return false;
    } else if (field.name === "name" && !field.value.trim()) {
      message = "Please enter your name.";
    } else if (field.name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim())) {
      message = "Please enter a valid email address.";
    } else if (!field.checkValidity()) {
      message = field.validationMessage;
    }
    if (message) {
      if (current !== index) showStep(index);
      const feedback = step.querySelector(".field-error");
      if (feedback) {
        feedback.textContent = message;
        feedback.hidden = false;
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", feedback.id);
        field.focus();
      } else {
        field.setCustomValidity(message);
        field.reportValidity();
      }
      return false;
    }
  }
  return true;
}

idea.addEventListener("input", syncNextButtons);
form.addEventListener("change", syncNextButtons);

for (const field of form.elements) {
  field.addEventListener("input", () => {
    field.setCustomValidity?.("");
    const step = field.closest(".step");
    if (step) clearValidation(step);
    if (!error.hidden) { error.hidden = true; error.textContent = ""; }
  });
}

form.addEventListener("click", (event) => {
  if (busy) return;
  const next = event.target.closest("[data-next]");
  const back = event.target.closest("[data-back]");
  if (next && validate(current)) showStep(current + 1);
  if (back) showStep(current - 1);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  if (current < steps.length - 1) {
    if (validate(current)) showStep(current + 1);
    return;
  }
  for (let i = 0; i < steps.length; i++) if (!validate(i)) return;
  const data = Object.fromEntries(new FormData(form));
  const payload = JSON.stringify(data);
  if (lastPayload && payload !== lastPayload) requestId = crypto.randomUUID();
  lastPayload = payload;
  data.requestId = requestId;
  busy = true;
  const buttons = [...dialog.querySelectorAll("button")];
  const contactFields = [...steps[current].querySelectorAll("input")];
  contactFields.forEach(field => { field.readOnly = true; });
  buttons.forEach(button => { button.disabled = true; });
  form.setAttribute("aria-busy", "true");
  submit.textContent = "Sending…";
  error.hidden = true;
  error.textContent = "";
  try {
    const response = await fetch("/api/build-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok !== true) throw new Error(result.error || "We couldn't send your idea. Please try again.");
    flow.hidden = true;
    confirmation.hidden = false;
    form.reset();
    completed = true;
    confirmation.querySelector("h2").focus({ preventScroll: true });
    dialog.scrollTop = 0;
    try { window.gtag?.("event", "generate_lead", { form_name: "custom_build" }); } catch { /* Analytics must never interrupt confirmation. */ }
  } catch (err) {
    error.textContent = err.name === "TimeoutError" ? "The request timed out. Try again; your details are still here." : err.message || "We couldn't send your idea. Please try again.";
    error.hidden = false;
    error.scrollIntoView({ block: "nearest" });
  } finally {
    busy = false;
    form.removeAttribute("aria-busy");
    contactFields.forEach(field => { field.readOnly = false; });
    buttons.forEach(button => { button.disabled = false; });
    syncNextButtons();
    submit.textContent = "Send my idea";
  }
});


