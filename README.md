# CCH Cancer Screening – Vercel app

Browser app (Vercel) → `/api/sheet` (Vercel function) → Google Apps Script → your Google Sheet.

## 1. Google Sheet + Apps Script (about 5 min)
1. Open your Google Sheet (the converted "CCH – Cancer Screening Responses", tab **Form Responses 1**).
2. Extensions → Apps Script. Delete any existing code, paste the contents of `apps-script/Code.gs`.
3. At the top, set `SECRET` to a long random string (keep a copy). Check `SPREADSHEET_ID` is your sheet's ID.
4. Select `setup` in the function dropdown → Run → approve permissions. (Writes the 6 extra columns, 119–124.)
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

## Changing the Apps Script later
Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy (the URL stays the same).

## Notes
- Every screening is one row. Saving again updates the same row (matched on Screening ID, column 119).
- Rows added by the old Google Form have no Screening ID, so they do not appear in the app list.
- Column 124 holds the full record as JSON; that is what re-opens a screening for editing.
- Don't rename or reorder the first 118 headings.
