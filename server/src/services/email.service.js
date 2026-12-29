import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';

export const isEmailEnabled = () => {
  if (overrideTransporter) return true;
  const host = String(env.smtpHost || '').trim();
  if (!host || host.startsWith('replace_')) return false;
  if (LOOPBACK_HOSTS.has(host.toLowerCase())) return true;
  return Boolean(env.smtpUser && env.smtpPass);
};

let transporterCache = null;
let overrideTransporter = null;
const pendingTasks = new Set();

export const __setEmailTransporterForTests = (t) => {
  overrideTransporter = t || null;
};

export const __resetEmailTransporterForTests = () => {
  overrideTransporter = null;
  transporterCache = null;
};

const getTransporter = () => {
  if (overrideTransporter) return overrideTransporter;
  if (!transporterCache) {
    transporterCache = nodemailer.createTransport({
      host: env.smtpHost,
      port: Number(env.smtpPort || 587),
      secure: Boolean(env.smtpSecure),
      auth: env.smtpUser && env.smtpPass ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
      connectionTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transporterCache;
};

export const trackEmailTask = (promise) => {
  const tracked = Promise.resolve(promise).catch((err) => {
    console.warn('[email] Background notification failed:', err?.message || err);
  });
  pendingTasks.add(tracked);
  tracked.then(() => pendingTasks.delete(tracked)).catch(() => {});
  return tracked;
};

export const flushEmailTasks = async () => {
  while (pendingTasks.size > 0) {
    await Promise.allSettled([...pendingTasks]);
  }
};

export const sendEmail = async ({ to, subject, html, text }, { transporter = null } = {}) => {
  if (!to || typeof to !== 'string') return { sent: false, reason: 'Missing recipient email address' };
  if (!transporter && !isEmailEnabled()) {
    return {
      sent: false,
      reason: 'SMTP is not configured. Set SMTP_HOST (and SMTP_USER / SMTP_PASS for remote servers) in server/.env.',
    };
  }
  try {
    const client = transporter || getTransporter();
    const info = await client.sendMail({
      from: env.smtpFrom,
      to,
      subject,
      html,
      text,
    });
    return { sent: true, messageId: info?.messageId || null };
  } catch (err) {
    console.warn(`[email] Delivery failed for ${to}: ${err?.message || err}`);
    return { sent: false, reason: err?.message || 'SMTP delivery failed' };
  }
};

const shell = (heading, innerHtml) => `
<div style="margin:0;padding:24px;background:#F8F4EC;font-family:Arial,Helvetica,sans-serif;color:#14213D;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e8e0d2;">
    <div style="background:#14213D;padding:20px 28px;color:#ffffff;">
      <div style="font-size:20px;font-weight:bold;letter-spacing:0.3px;">THE Kumbh Travels</div>
      <div style="font-size:11px;color:#F2A93B;letter-spacing:1.5px;text-transform:uppercase;margin-top:3px;">Pilgrimage Journeys</div>
    </div>
    <div style="padding:28px;">
      <h2 style="margin:0 0 16px;font-size:20px;color:#14213D;">${escapeHtml(heading)}</h2>
      ${innerHtml}
    </div>
    <div style="background:#F8F4EC;padding:16px 28px;font-size:11px;color:#6b7280;line-height:1.6;">
      <div>THE Kumbh Travels is an independent travel agency and is not affiliated with any government body.</div>
      <div style="margin-top:4px;"><a href="${escapeHtml(env.clientUrl)}" style="color:#D97706;text-decoration:none;">${escapeHtml(env.clientUrl)}</a></div>
    </div>
  </div>
</div>`;

const p = (text) => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#2d3748;">${text}</p>`;

const btn = (href, label) =>
  `<p style="margin:20px 0;"><a href="${escapeHtml(href)}" style="display:inline-block;background:#E67E22;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px;font-weight:bold;">${escapeHtml(label)}</a></p>`;

const tableRows = (rows) =>
  `<table style="width:100%;border-collapse:collapse;margin:12px 0 18px;font-size:13px;">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;color:#6b7280;width:42%;">${escapeHtml(k)}</td><td style="padding:8px 0;border-bottom:1px solid #eee;font-weight:bold;color:#14213D;">${v}</td></tr>`
    )
    .join('')}</table>`;

const bookingSummaryRows = (b) => {
  const rows = [
    ['Booking Reference', escapeHtml(b.bookingId)],
    ['Journey', escapeHtml(b.packageSnapshot?.title || 'Stays & Transport')],
    ['Travel Date', escapeHtml(fmtDate(b.travelDate))],
    ['Travellers', escapeHtml(b.passengers?.totalGuests || 1)],
  ];
  if (b.pricing?.packageAmount) rows.push(['Package Amount', escapeHtml(fmtINR(b.pricing.packageAmount))]);
  if (b.pricing?.hotelAmount) rows.push(['Stays Amount', escapeHtml(fmtINR(b.pricing.hotelAmount))]);
  if (b.pricing?.transportAmount) rows.push(['Transport Amount', escapeHtml(fmtINR(b.pricing.transportAmount))]);
  rows.push(['Total Amount', `${escapeHtml(fmtINR(b.pricing?.totalAmount))} (${escapeHtml(b.pricing?.currency || 'INR')})`]);
  return rows;
};

const bookingLink = (b) => `${env.clientUrl}/bookings/${b._id}`;

const recipientForBooking = (b) => b.passengers?.email;

export const sendWelcomeEmail = (user) =>
  sendEmail({
    to: user.email,
    subject: `Welcome to THE Kumbh Travels, ${user.name.split(' ')[0]}`,
    html: shell(
      `Namaste, ${user.name.split(' ')[0]}`,
      p('Thank you for creating an account with THE Kumbh Travels. Explore curated pilgrimage packages, stays, and transport with transparent pricing.') +
        btn(`${env.clientUrl}/packages`, 'Explore Packages') +
        p('Manage your bookings, wishlist, and enquiries anytime from your <a href="' + escapeHtml(`${env.clientUrl}/dashboard`) + '">customer dashboard</a>.')
    ),
    text: `Namaste ${user.name.split(' ')[0]}, welcome to THE Kumbh Travels. Explore packages at ${env.clientUrl}/packages and manage your trips at ${env.clientUrl}/dashboard.`,
  });

export const sendPasswordResetEmail = (user, resetUrl) =>
  sendEmail({
    to: user.email,
    subject: 'Reset your password — THE Kumbh Travels',
    html: shell(
      'Password Reset Request',
      p(`Namaste ${escapeHtml(user.name.split(' ')[0])},`) +
        p('We received a request to reset the password for your THE Kumbh Travels account. This link expires in <strong>30 minutes</strong>.') +
        btn(resetUrl, 'Reset Password') +
        p('If the button does not work, copy and paste this link into your browser:<br/>' + `<span style="word-break:break-all;font-size:12px;">${escapeHtml(resetUrl)}</span>`) +
        p('If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.')
    ),
    text: `Reset your THE Kumbh Travels password within 30 minutes using this link: ${resetUrl}\nIf you did not request this, ignore this email.`,
  });

export const sendBookingCreatedEmail = async (booking) => {
  const summary = tableRows(bookingSummaryRows(booking));
  const customerResult = await sendEmail({
    to: recipientForBooking(booking),
    subject: `Booking received (${booking.bookingId}) — payment pending`,
    html: shell(
      'Your Booking Request Is Saved',
      p(`Namaste ${escapeHtml(booking.passengers?.fullName || 'Traveller')}, we have saved your booking details. Your journey is <strong>not yet confirmed</strong> — please complete payment to confirm it.`) +
        summary +
        p('Status: <strong>Payment Pending</strong>. Inventory is temporarily held for this booking while it awaits payment or cancellation.') +
        btn(bookingLink(booking), 'View Booking & Pay')
    ),
    text: `Booking ${booking.bookingId} created. Status: Payment Pending (not yet confirmed). Total: ${fmtINR(booking.pricing?.totalAmount)}. Travel date: ${fmtDate(booking.travelDate)}. View/pay: ${bookingLink(booking)}`,
  });

  let adminResult = { sent: false, reason: 'No admin notification email configured' };
  if (env.adminNotifyEmail) {
    adminResult = await sendEmail({
      to: env.adminNotifyEmail,
      subject: `[Admin] New booking ${booking.bookingId} (${fmtINR(booking.pricing?.totalAmount)})`,
      html: shell(
        'New Booking Created',
        tableRows([
          ['Booking ID', escapeHtml(booking.bookingId)],
          ['Customer', escapeHtml(`${booking.passengers?.fullName || ''} (${booking.passengers?.email || ''})`)],
          ['Mobile', escapeHtml(booking.passengers?.mobile || '—')],
          ...bookingSummaryRows(booking).slice(1),
        ]) + btn(`${env.clientUrl}/admin/bookings`, 'Open Admin Bookings')
      ),
      text: `New booking ${booking.bookingId} by ${booking.passengers?.fullName} (${booking.passengers?.email}). Total ${fmtINR(booking.pricing?.totalAmount)}. Status payment_pending.`,
    });
  }
  return { customer: customerResult, admin: adminResult };
};

export const sendBookingCancelledEmail = async (booking) => {
  const isRefundPending = booking.status === 'refund_pending';
  const heading = isRefundPending ? 'Cancellation Received — Refund Under Review' : 'Booking Cancelled';
  const detail = isRefundPending
    ? 'Your confirmed booking has been cancelled and its reserved inventory has been released. <strong>No refund has been paid out yet.</strong> Your refund is in <strong>refund pending</strong> status and will be processed only after review and Razorpay refund confirmation.'
    : 'Your unpaid booking has been cancelled and its reserved inventory has been released. No payment was captured for this booking, so no refund is due.';
  const reason = booking.cancellation?.reason ? p(`Reason: ${escapeHtml(booking.cancellation.reason)}`) : '';

  const customerResult = await sendEmail({
    to: recipientForBooking(booking),
    subject: isRefundPending ? `Cancellation & refund review (${booking.bookingId})` : `Booking cancelled (${booking.bookingId})`,
    html: shell(
      heading,
      p(detail) + tableRows(bookingSummaryRows(booking)) + reason + btn(bookingLink(booking), 'View Booking Status')
    ),
    text: `${isRefundPending ? 'Booking cancelled; refund is pending review (no refund processed yet).' : 'Booking cancelled; no payment was captured so no refund is due.'} Ref: ${booking.bookingId}. Track: ${bookingLink(booking)}`,
  });

  let adminResult = { sent: false };
  if (env.adminNotifyEmail) {
    adminResult = await sendEmail({
      to: env.adminNotifyEmail,
      subject: `[Admin] Booking ${booking.bookingId} cancelled by customer (${booking.status})`,
      html: shell('Customer Cancellation', tableRows(bookingSummaryRows(booking).concat([['New Status', escapeHtml(booking.status)]]))),
      text: `Booking ${booking.bookingId} cancelled. Status ${booking.status}. Reason: ${booking.cancellation?.reason || '—'}`,
    });
  }
  return { customer: customerResult, admin: adminResult };
};

const STATUS_COPY = {
  confirmed: {
    heading: 'Booking Confirmed',
    text: 'Your booking is now <strong>confirmed</strong>. Please keep your booking reference handy for your journey.',
    subject: (id) => `Booking confirmed (${id})`,
  },
  refund_pending: {
    heading: 'Refund Review In Progress',
    text: 'Your booking is marked <strong>refund pending</strong>. A refund has not been processed yet; we will update you once it is completed.',
    subject: (id) => `Refund review pending (${id})`,
  },
  refunded: {
    heading: 'Refund Completed',
    text: 'Your booking status has been updated to <strong>refunded</strong>. Please allow a few business days for your bank or card issuer to reflect the credit, depending on your payment provider.',
    subject: (id) => `Booking refund processed (${id})`,
  },
  cancelled: {
    heading: 'Booking Cancelled',
    text: 'Your booking has been cancelled and any reserved inventory has been released.',
    subject: (id) => `Booking cancelled (${id})`,
  },
};

export const sendBookingStatusUpdatedEmail = (booking, note = '') => {
  const copy = STATUS_COPY[booking.status] || {
    heading: 'Booking Status Updated',
    text: `Your booking status is now <strong>${escapeHtml(booking.status)}</strong>.`,
    subject: (id) => `Booking status update (${id})`,
  };
  return sendEmail({
    to: recipientForBooking(booking),
    subject: copy.subject(booking.bookingId),
    html: shell(
      copy.heading,
      p(copy.text) + tableRows(bookingSummaryRows(booking)) + (note ? p(`Note from our team: ${escapeHtml(note)}`) : '') + btn(bookingLink(booking), 'View Booking')
    ),
    text: `${copy.heading}: ${booking.bookingId}. Total ${fmtINR(booking.pricing?.totalAmount)}. ${note ? 'Note: ' + note : ''} View: ${bookingLink(booking)}`,
  });
};

export const sendPaymentConfirmedEmail = (booking, payment) => {
  const isConfirmed = booking.status === 'confirmed';
  const heading = isConfirmed ? 'Payment Received — Booking Confirmed' : 'Payment Received — Cancellation Refund Review';
  const body = isConfirmed
    ? p('We have verified your payment with Razorpay and your booking is now <strong>confirmed</strong>. You can download your invoice from the booking page.')
    : p('We received your payment, but this booking had already been cancelled. Its status is <strong>refund pending</strong> — a refund has <strong>not</strong> been issued yet and requires review.');
  return sendEmail({
    to: recipientForBooking(booking),
    subject: isConfirmed ? `Payment confirmed (${booking.bookingId})` : `Payment received after cancellation (${booking.bookingId})`,
    html: shell(
      heading,
      body +
        tableRows(bookingSummaryRows(booking).concat([['Amount Paid', escapeHtml(fmtINR(payment?.amount))]])) +
        btn(bookingLink(booking), 'View Confirmed Booking & Invoice')
    ),
    text: isConfirmed
      ? `Payment of ${fmtINR(payment?.amount)} received. Booking ${booking.bookingId} is CONFIRMED. Details: ${bookingLink(booking)}`
      : `Payment of ${fmtINR(payment?.amount)} received after cancellation of ${booking.bookingId}. Status refund_pending (refund not yet issued).`,
  });
};

export const sendEnquiryAcknowledgementEmail = (enquiry) =>
  sendEmail({
    to: enquiry.email,
    subject: `We received your enquiry (${enquiry.referenceId})`,
    html: shell(
      'Thank You for Contacting Us',
      p(`Namaste ${escapeHtml(enquiry.name.split(' ')[0])}, our support team has received your enquiry and will review it.`) +
        tableRows([
          ['Reference ID', escapeHtml(enquiry.referenceId)],
          ['Subject', escapeHtml(enquiry.subject)],
          ...(enquiry.packageTitle ? [['Package', escapeHtml(enquiry.packageTitle)]] : []),
          ['Current Status', 'New'],
        ]) +
        `<div style="background:#F8F4EC;border-radius:10px;padding:12px;font-size:13px;white-space:pre-wrap;">${escapeHtml(enquiry.message)}</div>` +
        p('To check status later, visit our Contact page and enter your Reference ID and this email address.')
    ),
    text: `We received your enquiry ${enquiry.referenceId} (Subject: ${enquiry.subject}). Track status at ${env.clientUrl}/contact using this reference ID and your email.`,
  });

export const sendEnquiryAdminAlertEmail = (enquiry) => {
  if (!env.adminNotifyEmail) return Promise.resolve({ sent: false, reason: 'No admin notification email configured' });
  return sendEmail({
    to: env.adminNotifyEmail,
    subject: `[Enquiry ${enquiry.referenceId}] ${enquiry.subject}`,
    html: shell(
      'New Customer Enquiry',
      tableRows([
        ['Reference ID', escapeHtml(enquiry.referenceId)],
        ['Name', escapeHtml(enquiry.name)],
        ['Email', escapeHtml(enquiry.email)],
        ['Phone', escapeHtml(enquiry.phone || '—')],
        ...(enquiry.packageTitle ? [['Package', escapeHtml(enquiry.packageTitle)]] : []),
      ]) +
        `<div style="background:#F8F4EC;border-radius:10px;padding:12px;font-size:13px;white-space:pre-wrap;">${escapeHtml(enquiry.message)}</div>` +
        btn(`${env.clientUrl}/admin/enquiries`, 'Open Admin Enquiries')
    ),
    text: `New enquiry ${enquiry.referenceId} from ${enquiry.name} (${enquiry.email}, ${enquiry.phone || 'no phone'}): ${enquiry.subject}\n${enquiry.message}`,
  });
};

export const sendEnquiryReplyEmail = (enquiry) =>
  sendEmail({
    to: enquiry.email,
    subject: `Update on your enquiry (${enquiry.referenceId})`,
    html: shell(
      'Update on Your Enquiry',
      tableRows([
        ['Reference ID', escapeHtml(enquiry.referenceId)],
        ['Subject', escapeHtml(enquiry.subject)],
        ['Status', escapeHtml(enquiry.status.replace('_', ' ').toUpperCase())],
      ]) +
        (enquiry.customerReply
          ? `<div style="background:#F8F4EC;border-radius:10px;padding:14px;font-size:14px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(enquiry.customerReply)}</div>`
          : p('Our team has reviewed your enquiry and updated its status.')) +
        btn(`${env.clientUrl}/contact`, 'View or Track Enquiry')
    ),
    text: `Update on enquiry ${enquiry.referenceId} (${enquiry.subject}). Status: ${enquiry.status}.${enquiry.customerReply ? '\n\nReply: ' + enquiry.customerReply : ''}\nTrack at ${env.clientUrl}/contact`,
  });
