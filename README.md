# EGYPTRA — Standalone E-Book

This is a separate, book-only responsive website. Its entry page is `index.html`.

## Included
- Responsive phone, tablet, and desktop layout.
- PDF.js rendering and PageFlip page-turn animation.
- Page navigation, searchable page index, zoom, and fullscreen.
- EGYPTRA branding and standalone assets.

## PDF source
The reader currently uses the EGYPTRA PDF hosted on Cloudflare R2:
`https://pub-9ded23dbe03140e887803f1f2f435a31.r2.dev/Egyptra_compressed.pdf`

If you replace the PDF, update `BOOK_URL` at the top of `js/book.js`.
The PDF host must allow CORS from the deployed site and support byte-range requests for best loading performance.

## Run locally
From this folder:
`python -m http.server 8000`
Then open `http://localhost:8000`.

## Deploy
Upload the **contents of this folder** to Netlify, Cloudflare Pages, or another static host.
