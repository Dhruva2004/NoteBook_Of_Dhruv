// Vercel serverless function: /api/contact
// Required environment variables:
// RESEND_API_KEY, CONTACT_TO_EMAIL, AUTOREPLY_URL, AUTOREPLY_SECRET
// Optional: CONTACT_FROM_EMAIL (must be a verified sender in Resend for production).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { success: false, error: 'Method not allowed.' });
  }

  // const { RESEND_API_KEY, CONTACT_TO_EMAIL, AUTOREPLY_URL, AUTOREPLY_SECRET } = process.env;
  // if (!RESEND_API_KEY || !CONTACT_TO_EMAIL || !AUTOREPLY_URL || !AUTOREPLY_SECRET) {
  //   console.error('Contact API configuration is incomplete.');
  //   return json(res, 500, { success: false, error: 'The contact form is not configured yet.' });
  // }

const required = [
  'RESEND_API_KEY',
  'CONTACT_TO_EMAIL',
  'AUTOREPLY_URL',
  'AUTOREPLY_SECRET'
];

const missing = required.filter(
  key => !process.env[key]?.trim()
);

if (missing.length > 0) {
  console.error('Missing environment variables:', missing);

  return json(res, 500, {
    success: false,
    error: 'Contact configuration incomplete.',
    missing
  });
}

const {
  RESEND_API_KEY,
  CONTACT_TO_EMAIL,
  AUTOREPLY_URL,
  AUTOREPLY_SECRET
} = process.env;

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== 'object') {
    return json(res, 400, { success: false, error: 'Invalid request.' });
  }

  // Quietly accept bot submissions without sending email.
  if (typeof body.website === 'string' && body.website.trim()) {
    return json(res, 200, { success: true, autoreplySent: false });
  }

  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().slice(0, 254);
  const subject = String(body.subject || 'Portfolio enquiry').trim().slice(0, 160) || 'Portfolio enquiry';
  const message = String(body.message || '').trim().slice(0, 5000);

  if (name.length < 2 || !EMAIL_RE.test(email) || message.length < 5) {
    return json(res, 400, { success: false, error: 'Please check your name, email address and message.' });
  }

  const from = process.env.CONTACT_FROM_EMAIL || 'onboarding@resend.dev';
  const safeSubject = subject.replace(/[\r\n]+/g, ' ');
  const ownerText = [
    'New portfolio contact form message',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Project type: ${safeSubject}`,
    '',
    'Message:',
    message
  ].join('\n');

  // First notify the site owner through Resend.
  const ownerResponse = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: [CONTACT_TO_EMAIL],
      reply_to: email,
      subject: `Portfolio enquiry: ${safeSubject}`,
      text: ownerText
    })
  });

  if (!ownerResponse.ok) {
    const detail = await ownerResponse.text().catch(() => '');
    console.error('Resend rejected contact notification:', ownerResponse.status, detail.slice(0, 500));
    return json(res, 502, { success: false, error: 'Your message could not be delivered. Please try again later.' });
  }

  // Then ask the private Apps Script web app to send a fixed confirmation from Gmail.
  // let autoreplySent = false;
  // try {
    // const replyResponse = await fetch(AUTOREPLY_URL, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({
    //     secret: AUTOREPLY_SECRET,
    //     name,
    //     email
    //   }),
    //   redirect: 'follow'
    // });
    // if (replyResponse.ok) {
    //   const replyResult = await replyResponse.json().catch(() => null);
    //   autoreplySent = Boolean(replyResult && replyResult.success);
    // 
  
let autoreplySent = false;

try {
  const replyResponse = await fetch(AUTOREPLY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      secret: AUTOREPLY_SECRET,
      name,
      email
    }),
    redirect: 'follow'
  });

  const responseText = await replyResponse.text();

  console.log('Apps Script HTTP status:', replyResponse.status);
  console.log('Apps Script response:', responseText);

  try {
    const replyResult = JSON.parse(responseText);
    autoreplySent = replyResponse.ok && replyResult.success === true;
  } catch (error) {
    console.error('Apps Script returned non-JSON response.');
  }

} catch (error) {
  console.error('Automatic confirmation request failed:', error.message);
}

  }
  } catch (error) {
    console.error('Automatic confirmation request failed:', error.message);
  }

  return json(res, 200, { success: true, autoreplySent });
}
