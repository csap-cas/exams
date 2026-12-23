# Student site (Netlify, free): setup

The student exam page must be served from a real https address so the camera works. This folder is that site. Teacher and Builder pages stay in Apps Script.

## 1. Update Apps Script first (Phase 1 backend)
1. Paste `Code.gs`, `Grades.gs` and `appsscript.json` from the `backend` folder of the private source project into your Apps Script project. Compare with the live code first: `docs/setup-grades.md` in that project has every step.
2. Run `_selfTest` once. This build needs **no new permission** (Sheets only), so existing approval keeps working.
   - Optional, later: to turn on the start-of-exam photo, add `"https://www.googleapis.com/auth/drive"` to `oauthScopes` in `appsscript.json`, run `_selfTest` and approve the Drive prompt, change `var DRIVE_OK = false;` to `true` in `Code.gs`, then deploy a new version. Do this when no exam is running.
3. **Deploy > Manage deployments > Edit > New version.** The `/exec` URL stays the same. Copy it.

## 2. Point the site at Apps Script
Open `config.js` in this folder (`student` in the source project) and paste the `/exec` URL between the quotes:
`var API_URL = 'https://script.google.com/macros/s/XXXX/exec';`

## 3. Put the folder on Netlify
1. Create a free account at netlify.com (no card needed).
2. Go to app.netlify.com/drop and drag this whole folder onto the page.
3. Netlify gives you `https://<name>.netlify.app`. Student links are `https://<name>.netlify.app/?exam=<exam id>` (single exam) or `?t=<your class slug>` (class list). "My grades" is `https://<name>.netlify.app/grades.html`.
4. After any change to this folder, drag the folder onto the site's **Deploys** page again.

The microphone is used only when an exam has Record audio on. The pages refuse to be shown inside another site. `faceapi/` holds the face-detection files so nothing loads from a third-party CDN during an exam.

## 4. Check before real students use it
Open the link on the device students will use (laptop and phone):
- Plain exam: start, answer, submit, then see the attempt in Results.
- Camera exam: Enable camera, look at the screen. A held side-glance should warn (Strict) or just count (Lenient); a short glance should not. Talking for a few seconds raises Talks but never locks.
- Camera denied on an optional exam: it still starts and the attempt shows `no camera`.
- My grades: open `grades.html`. It shows the sign-in form.
- Refresh mid-exam: no new selfie, counts kept.

