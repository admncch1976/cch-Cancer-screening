# CCH Cancer Screening – Vercel app

Browser app (Vercel) → `/api/sheet` (Vercel function) → Google Apps Script → your Google Sheet.

## 1. Google Sheet + Apps Script (about 5 min)
1. Open your Google Sheet (the converted "CCH – Cancer Screening Responses", tab **Form Responses 1**).
2. Extensions → Apps Script. Delete any existing code, paste the contents of `apps-script/Code.gs`. **Whenever Code.gs changes, paste it again, then Deploy → Manage deployments → ✏️ Edit → New version.**
3. At the top, set `SECRET` to a long random string (keep a copy). Check `SPREADSHEET_ID` is your sheet's ID.
4. Select `setup` in the function dropdown → Run → approve permissions. (Writes the extra columns 119–125 and creates the **Doctors** tab.)
5. Deploy → New deployment → ⚙ Web app → Execute as **Me**, Who has access **Anyone** → Deploy.
6. Copy the Web app URL (ends in `/exec`).

## 2. Deploy to Vercel
1. Put this folder on GitHub (or run `npx vercel` inside it).
2. Import the repo in Vercel. Framework preset: **Other**. No build command.
3. Settings → Environment Variables:
   - `APPS_SCRIPT_URL` = the /exec URL
   - `SCRIPT_SECRET`   = same string as `SECRET` in Code.gs
   - `ACCESS_CODE`     = (recommended) a code staff type once to open the app
4. Deploy (or Redeploy after adding variables).

## Doctor profiles
- Stored in the **Doctors** tab: Doctor Name, Department, Hospital, Designation / Reg. No., Active.
- In the app tap the 👨‍⚕️ button (top right) to select, add, edit or remove a doctor. The choice is remembered on that device.
- Every new screening auto-fills doctor name, department and hospital (all still editable).
- You can also edit the Doctors tab directly in Google Sheets; set Active to "No" to hide someone.

## Changing the Apps Script later
Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy (the URL stays the same).

## Notes
- Every screening is one row. Saving again updates the same row (matched on Screening ID, column 119).
- Rows added by the old Google Form have no Screening ID, so they do not appear in the app list.
- Column 124 holds the full record as JSON; that is what re-opens a screening for editing.
- Column 3 is now **MRN No. (OP / IP)** (was "Hospital / OPD Registration Number"); `setup` renames it automatically in an existing sheet.
- Column 125 **Hospital** stores the hospital name for each screening.
- Column 126 **Temp ID** holds TEMP-001, TEMP-002… for patients without an MRN (assigned on first save; kept on repeat visits).
- Don't reorder the first 118 headings.

## Install as an app (PWA)
- Android / Chrome / Edge: open the site → tap **Install** on the banner (or browser menu → Install app).
- iPhone / iPad (Safari): **Share ⎙ → Add to Home Screen**.
- The app files are saved in the browser (service worker), so it opens instantly and the screen loads even with weak signal. Saving and viewing patient records still needs internet.
- Doctor choice is remembered per device. (On iPhone the installed app has its own storage, so choose the doctor once again after installing.)

## Making it faster
1. Vercel → Settings → Functions → **Function Region** → pick **Mumbai (bom1)** → redeploy. (Biggest win for users in India.)
2. Optional: in Apps Script add a time trigger for `keepWarm` every 5 minutes.
