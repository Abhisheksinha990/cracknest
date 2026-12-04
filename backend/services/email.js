// Sends emails (e.g. password reset links) through any SMTP provider:
// Gmail (with an App Password), Brevo, Resend, Outlook...
// Settings in backend/.env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM
//
// If SMTP is not set up yet, the email is printed in the backend console instead,
// so features like "forgot password" can still be tested locally.
const nodemailer = require('nodemailer');

let transporter = null;

const emailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 465 = SSL from the start, 587 = upgrades with STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  if (!emailConfigured()) {
    console.log(`\n[email] SMTP is not set up, so here is the email instead:\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return { sent: false };
  }
  await getTransporter().sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to, subject, text, html,
  });
  return { sent: true };
}

module.exports = { sendEmail, emailConfigured };
