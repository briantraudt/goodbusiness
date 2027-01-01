const RESEND_ENDPOINT = "https://api.resend.com/emails";
const CONTACT_RECIPIENT = "brian@goodbusinesshq.com";
const CONTACT_SENDER = "Good Business <hello@goodbusinesshq.com>";
const audienceOptions = new Set(["Personal","Family or friends","Team or business","Customers or public","Not sure"]);
const budgetOptions = new Set(["Not sure","$100–249","$250–499","$500–999","$1,000+"]);
const timingOptions = new Set(["Flexible","Within a week","Within a month","Exploring"]);

function clean(value, max) {
  return typeof value === "string" ? value.replace(/\0/g, "").trim().slice(0, max) : "";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body; }
  catch { return res.status(400).json({ error: "Invalid request." }); }
  if (!body || typeof body !== "object" || Array.isArray(body) || JSON.stringify(body).length > 16000) {
    return res.status(400).json({ error: "Invalid or oversized request." });
  }
  if (body.website) return res.status(200).json({ ok: true });
  const idea = clean(body.idea, 2000);
  const audience = clean(body.audience, 60);
  const features = clean(body.features, 1200);
  const budget = clean(body.budget, 30);
  const timing = clean(body.timing, 30);
  const name = clean(body.name, 100).replace(/[\r\n]/g, " ");
  const email = clean(body.email, 254).toLowerCase();
  const requestId = clean(body.requestId, 36);
  if (idea.length < 10 || !audienceOptions.has(audience) || !budgetOptions.has(budget) || !timingOptions.has(timing) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(requestId)) {
    return res.status(400).json({ error: "Please complete the idea, project details, and contact information." });
  }
  if (!process.env.RESEND_API_KEY) {
    return res.status(503).json({ error: "Email is temporarily unavailable. Please try again or contact brian@goodbusinesshq.com." });
  }
  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `custom-build/${requestId}`,
      },
      body: JSON.stringify({
        from: CONTACT_SENDER,
        to: [CONTACT_RECIPIENT],
        reply_to: email,
        subject: `Custom build request — ${name}`,
        text: `New Good Business custom build inquiry\n\nName: ${name}\nEmail: ${email}\nWho it's for: ${audience}\nBudget: ${budget}\nTiming: ${timing}\n\nIdea:\n${idea}\n\nMust-have features:\n${features || "Not specified"}\n\nReply directly to this email to discuss scope and pricing. No payment has been taken.`,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.id) {
      console.error("Custom build request: Email rejected.", { status: response.status });
      return res.status(502).json({ error: "We couldn't send your idea. Please try again or email brian@goodbusinesshq.com." });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Custom build request: Email delivery failed.", { name: err.name });
    return res.status(502).json({ error: "We couldn't send your idea. Please try again or email brian@goodbusinesshq.com." });
  }
}
