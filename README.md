<<<<<<< HEAD
# CeejLux Invoice Studio

A local-first invoice and receipt generator that runs entirely in the browser.
No account, no server, no uploads — your letterhead, logo, signatures, and
invoices are stored on your device.

## Features

- **Invoices** on A4 or A5, and **thermal receipts** on 80 mm (desk POS) or 58 mm (handheld)
- **Your letterhead** (upload an image) or one of three built-in header styles: Band, Minimal, Centred
- **Logo upload** shown in invoice and receipt headers; falls back to an initials monogram
- **Signature**: draw with mouse/trackpad/finger, type it in a handwriting font, or upload an image
- **Money**: line items, tax (VAT 7.5% default), discount % or fixed, shipping, multi-currency (₦, $, £, €) with amounts in words
- **Details**: invoice number, PO reference, issue/due dates, Draft/Sent/Unpaid/Paid status
- **Payment & bank** block, notes, and terms
- **Design**: drag blocks on the preview, fonts, table styles, accent colour, margins, saved named templates
- **Auto-save** plus a **My invoices** history (open, duplicate, delete)
- **Business profiles** and **customers** for reuse
- **PDF download** and **Print** (vector output via the browser print dialog)
- **Share** the PDF through your device's share sheet (WhatsApp, Mail, AirDrop…); browsers without file sharing download it instead
- **Backup / Import** as a JSON file

## How to use

1. Open `index.html` in a modern browser (Chrome, Edge, Safari, or Firefox). No install or build step.
2. Fill in **Your business** once — company details, optional letterhead and logo.
3. Choose the format: **Invoice** (A4/A5) or **Receipt** (80/58 mm).
4. Add customer, dates, items, tax, discount, bank details.
5. Click **Download PDF** or **Print**.

Receipts reuse the same data as the invoice. Their header style and which
sections appear (business, items, VAT, payment, thank-you, barcode) are set in
**Receipt options**.

## Header styles

Available in **Design → Header style** for invoices and **Receipt options →
Header style** for receipts:

- **Band** — dark accent bar
- **Minimal** — light header with a rule, brand left / contact right (stacked on receipts)
- **Centred** — classic centred logo, name, and contact

Uploading a letterhead image overrides the built-in header on invoices. Logos
keep their transparency and are printed in grayscale on thermal receipts.

## Where your data lives

| Data | Storage |
| --- | --- |
| Invoices, details, settings, templates | Browser `localStorage` |
| Letterhead, logo, signature images | Browser `IndexedDB` |

Nothing is uploaded anywhere. Clearing your browser's site data will erase
everything, so use **My invoices → Backup** regularly. Restore with **Import**.

## Hosting

Live at **https://invoice.apptester402.workers.dev/** (Cloudflare).

The app is a plain static site — no server code. To redeploy or move it:

1. Go to **Cloudflare Pages → Create a project → Direct Upload**.
2. Upload this folder (`index.html`, `app.js`, `styles.css`, `manifest.webmanifest`, `vendor/`, `ceejlux-logo.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `og-image.png`).
3. No build command or output directory is needed.

Any static host (Netlify, GitHub Pages, S3, a shared cPanel host) works the same
way. Opening `index.html` directly from disk also works.
Installing from the browser (Add to Home Screen / Install app) uses
`manifest.webmanifest` and the square icons.

## Link previews (share card)

Link previews use `og-image.png` (1200 × 630) through the Open Graph and Twitter
`summary_large_image` tags in `index.html`. The source for the card is
`mockup/share-card.html`; re-render it at 1200 × 630 if you change the branding.

Social crawlers require **absolute URLs**, already set to the live domain:

```html
<meta property="og:url" content="https://invoice.apptester402.workers.dev/">
<meta property="og:image" content="https://invoice.apptester402.workers.dev/og-image.png">
<meta name="twitter:image" content="https://invoice.apptester402.workers.dev/og-image.png">
```

If you move to a new domain, change all three tags and re-scrape the page in the
platform's debugger (Facebook Sharing Debugger, X Card Validator, LinkedIn Post
Inspector) to clear the old cache.

## Files

```
index.html            App shell and markup
styles.css            App and document styling
app.js                All application logic
manifest.webmanifest  Web app manifest (install / home screen)
vendor/               Bundled html2canvas, jsPDF, and web fonts (works offline)
ceejlux-logo.png      Brand wordmark used in the header styles
icon-192.png          Square app icon (192 px)
icon-512.png          Square app icon (512 px, also maskable)
apple-touch-icon.png  iOS home-screen icon (180 px)
og-image.png          1200 × 630 social share card
mockup/               Design references; share-card.html and app-icon.html are the sources
```

## Notes

- PDFs are rendered from the on-screen document, so what you see is what you get.
- Exported documents carry a small credit line: *Generated with CeejLux · Emmanuel*.
- Print uses the browser dialog; choose your printer or "Save as PDF".

---

=======
# CeejLux Invoice Studio

A local-first invoice and receipt generator that runs entirely in the browser.
No account, no server, no uploads — your letterhead, logo, signatures, and
invoices are stored on your device.

## Features

- **Invoices** on A4 or A5, and **thermal receipts** on 80 mm (desk POS) or 58 mm (handheld)
- **Your letterhead** (upload an image) or one of three built-in header styles: Band, Minimal, Centred
- **Logo upload** shown in invoice and receipt headers; falls back to an initials monogram
- **Signature**: draw with mouse/trackpad/finger, type it in a handwriting font, or upload an image
- **Money**: line items, tax (VAT 7.5% default), discount % or fixed, shipping, multi-currency (₦, $, £, €) with amounts in words
- **Details**: invoice number, PO reference, issue/due dates, Draft/Sent/Unpaid/Paid status
- **Payment & bank** block, notes, and terms
- **Design**: drag blocks on the preview, fonts, table styles, accent colour, margins, saved named templates
- **Auto-save** plus a **My invoices** history (open, duplicate, delete)
- **Business profiles** and **customers** for reuse
- **PDF download** and **Print** (vector output via the browser print dialog)
<<<<<<< HEAD
- **Share** the PDF through your device's share sheet (WhatsApp, Mail, AirDrop…); browsers without file sharing download it instead
=======
>>>>>>> 4c20eb732639353bfb384a97744addbd773dd788
- **Backup / Import** as a JSON file

## How to use

1. Open `index.html` in a modern browser (Chrome, Edge, Safari, or Firefox). No install or build step.
2. Fill in **Your business** once — company details, optional letterhead and logo.
3. Choose the format: **Invoice** (A4/A5) or **Receipt** (80/58 mm).
4. Add customer, dates, items, tax, discount, bank details.
5. Click **Download PDF** or **Print**.

Receipts reuse the same data as the invoice. Their header style and which
sections appear (business, items, VAT, payment, thank-you, barcode) are set in
**Receipt options**.

## Header styles

Available in **Design → Header style** for invoices and **Receipt options →
Header style** for receipts:

- **Band** — dark accent bar
- **Minimal** — light header with a rule, brand left / contact right (stacked on receipts)
- **Centred** — classic centred logo, name, and contact

Uploading a letterhead image overrides the built-in header on invoices. Logos
keep their transparency and are printed in grayscale on thermal receipts.

## Where your data lives

| Data | Storage |
| --- | --- |
| Invoices, details, settings, templates | Browser `localStorage` |
| Letterhead, logo, signature images | Browser `IndexedDB` |

Nothing is uploaded anywhere. Clearing your browser's site data will erase
everything, so use **My invoices → Backup** regularly. Restore with **Import**.

## Hosting

<<<<<<< HEAD
Live at **https://invoice.apptester402.workers.dev/** (Cloudflare).

The app is a plain static site — no server code. To redeploy or move it:

1. Go to **Cloudflare Pages → Create a project → Direct Upload**.
2. Upload this folder (`index.html`, `app.js`, `styles.css`, `manifest.webmanifest`, `vendor/`, `ceejlux-logo.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `og-image.png`).
=======
The app is a plain static site — no server code. To publish it:

1. Go to **Cloudflare Pages → Create a project → Direct Upload**.
2. Upload this folder (`index.html`, `app.js`, `styles.css`, `vendor/`, `ceejlux-logo.png`, `og-image.png`).
>>>>>>> 4c20eb732639353bfb384a97744addbd773dd788
3. No build command or output directory is needed.

Any static host (Netlify, GitHub Pages, S3, a shared cPanel host) works the same
way. Opening `index.html` directly from disk also works.
<<<<<<< HEAD
Installing from the browser (Add to Home Screen / Install app) uses
`manifest.webmanifest` and the square icons.
=======
>>>>>>> 4c20eb732639353bfb384a97744addbd773dd788

## Link previews (share card)

Link previews use `og-image.png` (1200 × 630) through the Open Graph and Twitter
`summary_large_image` tags in `index.html`. The source for the card is
`mockup/share-card.html`; re-render it at 1200 × 630 if you change the branding.

<<<<<<< HEAD
Social crawlers require **absolute URLs**, already set to the live domain:

```html
<meta property="og:url" content="https://invoice.apptester402.workers.dev/">
<meta property="og:image" content="https://invoice.apptester402.workers.dev/og-image.png">
<meta name="twitter:image" content="https://invoice.apptester402.workers.dev/og-image.png">
```

If you move to a new domain, change all three tags and re-scrape the page in the
platform's debugger (Facebook Sharing Debugger, X Card Validator, LinkedIn Post
Inspector) to clear the old cache.
=======
Social crawlers require **absolute URLs**. After deploying, update these two tags
with your real domain:

```html
<meta property="og:url" content="https://your-domain.example/">
<meta property="og:image" content="https://your-domain.example/og-image.png">
<meta name="twitter:image" content="https://your-domain.example/og-image.png">
```

If you change the tags, re-scrape the page in the platform's debugger
(Facebook Sharing Debugger, X Card Validator, LinkedIn Post Inspector) to clear
the old cache.
>>>>>>> 4c20eb732639353bfb384a97744addbd773dd788

## Files

```
index.html            App shell and markup
styles.css            App and document styling
app.js                All application logic
<<<<<<< HEAD
manifest.webmanifest  Web app manifest (install / home screen)
vendor/               Bundled html2canvas, jsPDF, and web fonts (works offline)
ceejlux-logo.png      Brand wordmark used in the header styles
icon-192.png          Square app icon (192 px)
icon-512.png          Square app icon (512 px, also maskable)
apple-touch-icon.png  iOS home-screen icon (180 px)
og-image.png          1200 × 630 social share card
mockup/               Design references; share-card.html and app-icon.html are the sources
=======
vendor/               Bundled html2canvas, jsPDF, and web fonts (works offline)
ceejlux-logo.png      App favicon and brand mark
og-image.png          1200 × 630 social share card
mockup/               Design references; share-card.html is the card source
>>>>>>> 4c20eb732639353bfb384a97744addbd773dd788
```

## Notes

- PDFs are rendered from the on-screen document, so what you see is what you get.
- Exported documents carry a small credit line: *Generated with CeejLux · Emmanuel*.
- Print uses the browser dialog; choose your printer or "Save as PDF".

---

>>>>>>> 76f6469bcf95eafeccafbbc017524da7d9b1243e
Built by CeejLux · Emmanuel.