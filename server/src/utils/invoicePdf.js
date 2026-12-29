import PDFDocument from 'pdfkit';

export const STATUS_LABELS = {
  pending: 'Pending',
  payment_pending: 'Payment Pending',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  refund_pending: 'Refund Pending',
  refunded: 'Refunded',
};

const fmtMoney = (n) => `Rs. ${Number(n || 0).toLocaleString('en-IN')}`;
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-');

export const streamInvoicePdf = (res, booking) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  const label = STATUS_LABELS[booking.status] || booking.status;
  const invoiceNo = `INV-${booking.bookingId}`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoiceNo}.pdf"`);
  doc.pipe(res);

  doc.fillColor('#1B2A4A').fontSize(22).text('THE Kumbh Travels', 50, 50);
  doc.fillColor('#F26B1D').fontSize(10).text('Pilgrimage Journeys | Prayagraj - Varanasi - Ayodhya', 50, 76);
  doc.fillColor('#1B2A4A').fontSize(16).text('BOOKING INVOICE', 380, 52, { align: 'right', width: 165 });
  doc.fontSize(10).fillColor('#333333').text(`Invoice No: ${invoiceNo}`, 380, 76, { align: 'right', width: 165 });

  doc.moveTo(50, 100).lineTo(545, 100).strokeColor('#E5E7EB').stroke();

  doc.fontSize(10).fillColor('#333333');
  doc.text(`Booking ID: ${booking.bookingId}`, 50, 115);
  doc.text(`Booked On: ${fmtDate(booking.createdAt)}`, 50, 130);
  doc.text(`Travel Date: ${fmtDate(booking.travelDate)}`, 50, 145);
  doc.font('Helvetica-Bold').text(`Status: ${label}`, 380, 115, { align: 'right', width: 165 });
  doc.font('Helvetica').text(`Currency: ${booking.pricing.currency}`, 380, 130, { align: 'right', width: 165 });

  doc.moveTo(50, 170).lineTo(545, 170).stroke();
  doc.font('Helvetica-Bold').fontSize(11).text('Traveller Details', 50, 182);
  doc.font('Helvetica').fontSize(10);
  doc.text(`Name: ${booking.passengers.fullName}`, 50, 200);
  doc.text(`Email: ${booking.passengers.email}`, 50, 215);
  doc.text(`Mobile: ${booking.passengers.mobile}`, 50, 230);
  doc.text(`Travellers: ${booking.passengers.adults} Adult(s), ${booking.passengers.children} Child(ren)`, 50, 245);
  if (booking.passengers.specialRequirements) {
    doc.text(`Special Requirements: ${booking.passengers.specialRequirements}`, 50, 260, { width: 495 });
  }

  const tableTop = booking.passengers.specialRequirements ? 295 : 275;
  doc.rect(50, tableTop, 495, 24).fill('#1B2A4A');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9);
  doc.text('Description', 60, tableTop + 7, { width: 280 });
  doc.text('Qty / Details', 345, tableTop + 7, { width: 110 });
  doc.text('Amount', 455, tableTop + 7, { width: 80, align: 'right' });

  let y = tableTop + 34;
  doc.fillColor('#222222').font('Helvetica').fontSize(10);

  const drawRow = (title, detail, qty, amount) => {
    if (y > 690) {
      doc.addPage();
      y = 60;
    }
    doc.font('Helvetica-Bold').text(title, 60, y, { width: 280 });
    doc.font('Helvetica').fillColor('#555555').fontSize(9).text(detail, 60, y + 14, { width: 280 });
    doc.fillColor('#222222').fontSize(10).text(qty, 345, y, { width: 110 });
    doc.text(fmtMoney(amount), 455, y, { width: 80, align: 'right' });
    y += 40;
    doc.moveTo(50, y - 8).lineTo(545, y - 8).strokeColor('#F1F1F1').stroke();
  };

  if (booking.packageSnapshot?.title) {
    const perPerson = booking.passengers.totalGuests > 0 ? booking.pricing.packageAmount / booking.passengers.totalGuests : 0;
    drawRow(
      `Package: ${booking.packageSnapshot.title}`,
      `${booking.packageSnapshot.durationDays}D/${booking.packageSnapshot.durationNights}N${booking.packageSnapshot.destinationName ? ' | ' + booking.packageSnapshot.destinationName : ''}`,
      `${booking.passengers.totalGuests} × ${fmtMoney(perPerson)}`,
      booking.pricing.packageAmount
    );
  }

  for (const r of booking.rooms) {
    drawRow(
      `Stay: ${r.hotelName}`,
      `${r.roomType} | ${fmtDate(r.checkIn)} to ${fmtDate(r.checkOut)}`,
      `${r.roomsRequested} × ${r.nights}N × ${fmtMoney(r.pricePerNight)}`,
      r.totalAmount
    );
  }

  for (const t of booking.transports) {
    drawRow(
      `Transport: ${t.name}`,
      `${t.pickupLocation} to ${t.dropLocation} | ${fmtDate(t.date)}`,
      `${t.quantity} × ${fmtMoney(t.price)}`,
      t.totalAmount
    );
  }

  y = Math.max(y, tableTop + 80);
  doc.rect(355, y, 190, 28).fill('#FFF4EB');
  doc.fillColor('#1B2A4A').font('Helvetica-Bold').fontSize(11).text('Total Amount', 365, y + 9);
  doc.text(fmtMoney(booking.pricing.totalAmount), 440, y + 9, { width: 95, align: 'right' });

  y += 50;
  doc.font('Helvetica').fontSize(9).fillColor('#555555');
  if (booking.status === 'payment_pending' || booking.status === 'pending') {
    doc.text('Important: This booking is NOT CONFIRMED yet. Payment has not been received. Seats/inventory are held temporarily and released if the booking is cancelled or expires.', 50, y, { width: 495 });
  } else if (booking.status === 'confirmed') {
    doc.text('Your booking is confirmed. Please carry a government-issued photo ID for all travellers. This invoice is computer generated.', 50, y, { width: 495 });
  } else if (booking.status === 'refund_pending') {
    doc.text(`Cancellation requested. Refund is pending review and gateway processing. Reason: ${booking.cancellation?.reason || '-'}`, 50, y, { width: 495 });
  } else {
    doc.text(`This booking is marked ${label}. Reason: ${booking.cancellation?.reason || '-'}`, 50, y, { width: 495 });
  }

  if (booking.packageSnapshot?.cancellationPolicy) {
    doc.text(`Cancellation Policy: ${booking.packageSnapshot.cancellationPolicy}`, 50, y + 45, { width: 495 });
  }

  doc.fontSize(8).fillColor('#888888').text('THE Kumbh Travels — Independent pilgrimage travel services. Not affiliated with government bodies or Kumbh organizers.', 50, 790, { width: 495, align: 'center' });

  doc.end();
};
