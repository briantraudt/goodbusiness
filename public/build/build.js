const dialog = document.querySelector("#build-dialog");
const opener = document.querySelector(".build-link");
const form = document.querySelector("#intake");
const flow = document.querySelector("#flow");
const steps = [...form.querySelectorAll(".step")];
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

function showStep(index) {
  current = index;
  stepCount.textContent = `Step ${index + 1} of ${steps.length}`;
  steps.forEach((step, i) => { step.hidden = i !== index; });
  steps[index].querySelector("h2").focus({ preventScroll: true });
  dialog.scrollTop = 0;
}

function validate(index) {
  for (const field of steps[index].querySelectorAll("input, select, textarea")) {
    field.setCustomValidity("");
    if (field.name === "idea" && field.value.trim().length < 10) {
      field.setCustomValidity("Please describe your idea in at least 10 characters.");
    }
    if (field.name === "name" && !field.value.trim()) field.setCustomValidity("Please enter your name.");
    if (!field.checkValidity()) {
      if (current !== index) showStep(index);
      field.reportValidity();
      return false;
    }
  }
  return true;
}

for (const field of form.elements) {
  field.addEventListener("input", () => field.setCustomValidity?.(""));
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
  buttons.forEach(button => { button.disabled = true; });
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
    window.gtag?.("event", "generate_lead", { form_name: "custom_build" });
  } catch (err) {
    error.textContent = err.name === "TimeoutError" ? "The request timed out. Try again; your details are still here." : err.message || "We couldn't send your idea. Please try again.";
    error.hidden = false;
  } finally {
    busy = false;
    buttons.forEach(button => { button.disabled = false; });
    submit.textContent = "Send my idea";
  }
});


