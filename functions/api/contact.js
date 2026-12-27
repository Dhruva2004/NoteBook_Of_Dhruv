// Cloudflare Pages Function: POST /api/contact
// Sends the contact form message to your inbox through the Resend email API,
// then sends the visitor a short auto-reply.
//
// Required environment variables (set in Cloudflare Pages → Settings → Environment variables):
//   RESEND_API_KEY      Resend API key (store as a secret, never in code)
//   CONTACT_TO_EMAIL    Where messages should arrive, e.g. dzdhruv14@gmail.com
// Optional:
//   CONTACT_FROM_EMAIL  Sender shown to recipients, e.g. "Portfolio <hello@yourdomain.com>"
//                       Defaults to Resend's test sender, which only delivers to your own Resend account email.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });

// Single-line fields only, to prevent header injection; trimmed and length-limited.
const clean = (value, max) =>
  String(value ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

const isEmail = (value) =>
  value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function sendEmail(env, payload) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Resend responded ${response.status}: ${detail}`);
  }
  return response.json();
}

export async function onRequestPost({ request, env }) {
  if (!env.RESEND_API_KEY || !env.CONTACT_TO_EMAIL) {
    console.error('Contact form is missing RESEND_API_KEY or CONTACT_TO_EMAIL');
    return json({ success: false, message: 'The contact form is not configured yet.' }, 500);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ success: false, message: 'Invalid request.' }, 400);
  }

  // Honeypot: real visitors never fill this hidden field. Bots that do get a fake success.
  if (clean(form.get('website'), 200)) {
    return json({ success: true, message: 'Message sent.' });
  }

  const name = clean(form.get('name'), 100);
  const email = clean(form.get('email'), 254);
  const subject = clean(form.get('subject'), 150) || 'Portfolio enquiry';
  const message = String(form.get('message') ?? '').trim().slice(0, 5000);

  if (name.length < 2) return json({ success: false, message: 'Please enter your name.' }, 422);
  if (!isEmail(email)) return json({ success: false, message: 'Please enter a valid email address.' }, 422);
  if (message.length < 5) return json({ success: false, message: 'Please write a message.' }, 422);

  const from = env.CONTACT_FROM_EMAIL || 'Portfolio <onboarding@resend.dev>';

  try {
    // 1) Message to you. Reply-To is the visitor, so hitting Reply goes to them.
    await sendEmail(env, {
      from,
      to: [env.CONTACT_TO_EMAIL],
      reply_to: email,
      subject: `New Contact: ${subject}`,
      text: `Name: ${name}\nEmail: ${email}\nSubject: ${subject}\n\nMessage:\n${message}\n`
    });
  } catch (error) {
    console.error('Contact email failed:', error);
    return json({
      success: false,
      message: 'Sorry, the message could not be sent right now. Please email dzdhruv14@gmail.com directly.'
    }, 500);
  }

  // 2) Auto-reply to the visitor. You already have the message, so a failure here is only logged.
  try {
    const safeName = escapeHtml(name);
    await sendEmail(env, {
      from,
      to: [email],
      subject: `Thanks for contacting me, ${name}!`,
      html: `<p>Hi ${safeName},</p>
<p>Thank you for reaching out through my portfolio website. I've received your message and will get back to you soon.</p>
<p>Best regards,<br><strong>Dhruv</strong></p>`,
      text: `Hi ${name},\n\nThank you for reaching out through my portfolio website. I've received your message and will get back to you soon.\n\n- Dhruv`
    });
  } catch (error) {
    console.error('Contact auto-reply failed:', error);
  }

  return json({ success: true, message: 'Message sent.' });
}

// Any other HTTP method gets a clear response instead of a generic error.
export async function onRequest() {
  return json({ success: false, message: 'Method not allowed.' }, 405);
}
