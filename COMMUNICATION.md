# Communication setup (codes, parent messages, documents)

## Delivery channels

1. **Email** — needed for applicant verification codes, password reset and PDF documents.
   Add to `.env.local`, then restart the server:

   ```env
   SMTP_HOST=smtp.example.com
   SMTP_PORT=587
   SMTP_USER=school@example.com
   SMTP_PASS=app-password
   SMTP_FROM=school@example.com
   PUBLIC_BASE_URL=https://school.example.com
   ```

   A Gmail **app password** works. Admin → Messages → Settings → **Delivery setup**
   shows whether email and the public link are ready — secrets are never displayed.

2. **WhatsApp / SMS** — configured in Admin → Messages → Settings.
   - `WhatsApp click-to-send (no gateway, free)`: opens `wa.me` with the message ready;
     staff send it from their own WhatsApp. No code can be sent this way.
   - `Twilio` or `My SMS company's web link`: automatic sending. Twilio WhatsApp needs
     the school's mobile number in Settings → School Profile and that number registered
     as a WhatsApp sender.

3. **PUBLIC_BASE_URL** — required for share links and Twilio PDF attachments. Localhost
   links cannot be opened by parents.

## Applicant signup codes

- If email is configured → the 6-digit code is emailed.
- Else if a WhatsApp/SMS gateway is configured → the code is sent to the phone.
- Else → no code can be delivered automatically. The UI tells the applicant to contact
  the school office. An administrator opens **Website → Admission inquiries** and uses
  **Issue office code** for that applicant; codes expire after 10 minutes.

## Parent messages and documents

Admin → Messages can prepare **absences, fee reminders, results-ready and date sheets**.
Each row has a WhatsApp link; with a gateway, "Send all" sends automatically. Result
cards, transcripts and challans can also be sent as PDFs from the student profile,
fee tools and reports. In manual WhatsApp mode, attach the PDF in the opened chat.

## Before go-live

- Set the school's name and logo in Settings → School Profile (white-label branding).
- Confirm **Delivery setup** shows the channels you intend to use.
- Test one code to a real email/phone and one parent document on a disposable number.
