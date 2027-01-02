# Book launch invitation

Guests open the link, write their name, choose "I'm coming" or "I'm not coming" (the buttons appear once a name is written), and guests who are coming get the card with their name on it (on the line and in a small QR code), on screen and as a PDF. Replies are saved to a Google Sheet.

## 1. Connect the Google Sheet

1. Open the sheet, then **Extensions > Apps Script**.
2. Delete what is there, paste all of `google-sheet/Code.gs`, and save.
3. **Deploy > New deployment**, choose type **Web app**.
4. Set **Execute as: Me** and **Who has access: Anyone**, then **Deploy** and allow access.
5. Copy the Web app URL (it ends in `/exec`).
6. Copy `.env.example` to `.env.local` and paste the URL after `GOOGLE_SCRIPT_URL=`.

Invitation replies fill the first tab, whose row 1 must hold these column names (in any order): ID, Full name, Come, Not come, Downloaded. The ID keeps each guest on one row, so a changed answer or a download updates their row instead of adding one. For Excel: **File > Download > Microsoft Excel**.

If you edit the script later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

The staff pages fill two more tabs, found by name and created if missing:

- **Sheet2**, guests who arrived: NO, ID, FULL NAME, TIME, INVITED (a checkbox, ticked when the name is also among the invitation replies), USER (who entered it)
- **Sheet3**, books sold: NO, ID, NAME, PAYMENT MODE, AMOUNT, USER

NO counts by itself. To rename these tabs, change their names near the top of `Code.gs` too. Keep the replies tab first.

### The admin sheet

Staff users are kept in a separate Google Sheet, in its first tab: ID, USER NAME, PASSWORD (scrambled), SESSION TIME (last sign-in), Access page URL. Set it up with the same steps as above, but paste `google-sheet/Admin.gs` and put its URL after `ADMIN_SCRIPT_URL=`.

## 2. Run it

    npm run dev

Open http://localhost:3000. Restart after changing `.env.local`.

### Staff pages

- `/attendee`: type a name and pick it from the invited list that appears, or tap **QR** and scan the small code on the guest's card to register them at once. A name is registered only once.
- `/payment`: the buyer's name (picked from the invited list, or typed), payment mode and amount paid.

- `/admin`: creates the users who can open those two pages, and chooses which of them each user gets.

The admin signs in as `mae` unless `ADMIN_USER` and `ADMIN_PASSWORD` are set; set them on the live site, because the built-in password is in the code. Every time a staff or admin page is opened or refreshed it asks for the password again; a page left open stays signed in for up to 12 hours. To remove a user or reset a password, delete their row in the admin sheet and create them again. A removed user who is already signed in stays so until they close the page, or 12 hours pass.

Phones only allow the camera on https addresses, so scan from the live site, or on this computer at localhost.

### Changing the card

The blank card is `public/card/invitation.pdf`. The site reads it as text from `public/card/invitation.txt`, because download managers seize PDF files. After changing the PDF, make the text again (Git Bash):

    base64 -w0 public/card/invitation.pdf > public/card/invitation.txt

## 3. Put it online

Deploy to any Next.js host, such as Vercel, and add `GOOGLE_SCRIPT_URL`, `ADMIN_SCRIPT_URL`, `ADMIN_USER` and `ADMIN_PASSWORD` to its environment variables. The live address is https://invitation.desalegnambaw.com; it is used for the link preview image and needs no setting. To use a different address, set `SITE_URL` on the host.
