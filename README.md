# Book launch invitation

Guests open the link, write their name, choose "I'm coming" or "I'm not coming" (the buttons appear once a name is written), and guests who are coming get the card with their name on it (on the line and in a small QR code), on screen and as a PDF. Replies are saved to a Google Sheet.

## 1. Connect the Google Sheet

1. Open the sheet, then **Extensions > Apps Script**.
2. Delete what is there, paste all of `google-sheet/Code.gs`, and save.
3. **Deploy > New deployment**, choose type **Web app**.
4. Set **Execute as: Me** and **Who has access: Anyone**, then **Deploy** and allow access.
5. Copy the Web app URL (it ends in `/exec`).
6. Copy `.env.example` to `.env.local` and paste the URL after `GOOGLE_SCRIPT_URL=`.

Replies fill the first tab, whose row 1 must hold these column names (in any order): ID, Full name, Come, Not come, Downloaded. The ID keeps each guest on one row, so a changed answer or a download updates their row instead of adding one. For Excel: **File > Download > Microsoft Excel**.

If you edit the script later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

## 2. Run it

    npm run dev

Open http://localhost:3000. Restart after changing `.env.local`.

## 3. Put it online

Deploy to any Next.js host, such as Vercel, and add `GOOGLE_SCRIPT_URL` to its environment variables. The live address is https://invitation.desalegnambaw.com; it is used for the link preview image and needs no setting. To use a different address, set `SITE_URL` on the host.
