// Vercel Serverless Function: POST /api/contact
// Sends the contact form message to your inbox through the Resend email API,
// then sends the visitor a short automatic reply.
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY      Resend API key (add as an encrypted/secret value)
//   CONTACT_TO_EMAIL    Where messages should arrive, e.g. dzdhruv14@gmail.com
//   CONTACT_FROM_EMAIL  Verified sender, e.g. "Dhruv <hello@yourdomain.com>"
//                       Without this, Resend's test sender can only deliver to
//                       your own Resend account email, so visitor auto-replies fail.

const clean = (value, max) =>
  String(value ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

const isEmail = (value) =>
  value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function sendEmail(apiKey, payload) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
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

// Vercel parses urlencoded and JSON bodies into req.body; tolerate a raw string too.
function readFields(body) {
  if (body && typeof body === 'object') return body;
  if (typeof body === 'string') {
    try {
      return Object.fromEntries(new URLSearchParams(body));
    } catch {
      return {};
    }
  }
  return {};
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;

  if (!apiKey || !to) {
    console.error('Contact form is missing RESEND_API_KEY or CONTACT_TO_EMAIL');
    return res.status(500).json({ success: false, message: 'The contact form is not configured yet.' });
  }

  const body = readFields(req.body);

  // Honeypot: real visitors never fill this hidden field. Bots that do get a fake success.
  if (clean(body.website, 200)) {
    return res.status(200).json({ success: true, message: 'Message sent.' });
  }

  const name = clean(body.name, 100);
  const email = clean(body.email, 254);
  const subject = clean(body.subject, 150) || 'Portfolio enquiry';
  const message = String(body.message ?? '').trim().slice(0, 5000);

  if (name.length < 2) return res.status(422).json({ success: false, message: 'Please enter your name.' });
  if (!isEmail(email)) return res.status(422).json({ success: false, message: 'Please enter a valid email address.' });
  if (message.length < 5) return res.status(422).json({ success: false, message: 'Please write a message.' });

  const from = process.env.CONTACT_FROM_EMAIL || 'Portfolio <onboarding@resend.dev>';

  try {
    // 1) Message to you. Reply-To is the visitor, so hitting Reply goes straight to them.
    await sendEmail(apiKey, {
      from,
      to: [to],
      reply_to: email,
      subject: `New Contact: ${subject}`,
      text: `Name: ${name}\nEmail: ${email}\nSubject: ${subject}\n\nMessage:\n${message}\n`
    });
  } catch (error) {
    console.error('Contact email failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Sorry, the message could not be sent right now. Please email dzdhruv14@gmail.com directly.'
    });
  }

  // 2) Automatic reply to the visitor. You already have their message, so a failure here is only logged.
  try {
    const safeName = escapeHtml(name);
    await sendEmail(apiKey, {
      from,
      to: [email],
      subject: `Thanks for contacting me, ${name}!`,
      html: `<p>Hi ${safeName},</p>\n<p>Thank you for reaching out through my portfolio website. I've received your message and will get back to you soon.</p>\n<p>Best regards,<br><strong>Dhruv</strong></p>`,
      text: `Hi ${name},\n\nThank you for reaching out through my portfolio website. I've received your message and will get back to you soon.\n\n- Dhruv`
    });
  } catch (error) {
    console.error('Contact auto-reply failed:', error);
  }

  return res.status(200).json({ success: true, message: 'Message sent.' });
}
