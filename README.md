# BriefReady

[Open the live demo](https://briefready-one-gamma.vercel.app/) · CodeOfDuty Round 2

A project review workspace for freelancers and small teams. Start with a pasted request, up to three supporting files, or one of the four sample cases. Select a finding to locate its exact source, review the suggested questions and edit the draft before sending it. The app never sends messages to the client.

## Try the bakery example

1. Choose **Try a sample** and select **Bakery website**.
2. Click **Analyze request**. Select **ASAP** to see why the launch date still needs an answer.
3. Choose **Edit brief** to jump below the Confirmed, Unclear and Missing table. You can also expand any finding and choose **Edit in brief** to focus its field. The menu and contact form appear in the checklist. Online payments stay under exclusions because the client explicitly ruled them out.
4. Edit a field and copy the draft or download it as a text file. The app labels your changes so they remain distinct from the original request.

## Ask for the missing details

1. Analyze the bakery example. Select **Clarify gaps** or expand a finding and choose **Answer question**. The Question assistant lists unresolved decisions in priority order.
2. Copy one question, or use **Copy questions** in the editor for a short list. Choose **Skip** when the client has not answered. Skipping leaves the decision open.
3. Enter the client's reply and choose **Add to brief**. This updates the matching draft field and removes the question from the open list. The source table and checklist stay unchanged. Review tasks separately before sharing. Manually edited question text is preserved. **Reset edits** clears answers and edits. Refreshing clears the workspace.

The assistant works locally with project-specific questions from lib/questions.ts. On a configured server, **Tailor with Gemini** offers an optional second step, even after local review. Review the preview before choosing **Generate questions**. The assistant sends up to 12 confirmed details and up to 12 outstanding questions per request, with their categories and IDs. They can contain excerpts from uploaded or pasted content. This step excludes typed answers, edited brief fields and file attachments. The server validates question structure and IDs, but a valid response may still miss the point. Review suggestions before sharing. If generation fails the current questions remain available.

## Run locally

Use Node.js 24 and npm. From the folder with package.json run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. For the production version use `npm run build` followed by `npm start`. For a single HTML file run `npm run offline` and open dist/BriefReady.html in Chrome. That version works without a web server and always uses local rules.

## Deploy on Vercel

The project root is the directory containing package.json. Import this directory through a Git repository in Vercel with the Next.js preset, or run the commands below in this directory after signing into your own Vercel account.

```sh
npx vercel login
npx vercel --prod
```

Choose a new project in your intended team. Keep the default Next.js output directory and the package build script. Do not select dist as the site root. Check the production URL in a signed-out browser and test a sample, a document and the editor before sharing. Vercel instructions: https://vercel.com/docs/frameworks/full-stack/nextjs

### Test Gemini on the live demo

1. Choose **Try a sample** and select **Bakery website**. Use synthetic content for testing.
2. Open **Settings**, select **Use Gemini for the next analysis**, and click **Done**.
3. Click **Analyze request**. Look for **Gemini + evidence checks** under the review heading. Select a finding to compare it with the original text.
4. Choose **Edit request**. The next analysis runs locally unless you opt in again. If a limit or provider error occurs, the review shows **Local rules** and a warning.

### Configure Gemini on your own deployment

Create a dedicated key in [Google AI Studio](https://aistudio.google.com/apikey). In Vercel, open the project's **Settings → Environment Variables**. Save `GEMINI_API_KEY` as **Sensitive** for **Production** and redeploy. Use a fresh key if a credential was ever shared in chat or committed to source control. Disable the exposed key in AI Studio. GitHub does not need the key.

Local review works without keys. To enable Gemini, put GEMINI_API_KEY in .env.local for development or in the Vercel project’s server-side Production environment variables, then rebuild and redeploy. Never use a public variable or commit the key. GEMINI_MODEL can override the default gemini-3.5-flash-lite with a model supported by your account. The model must support JSON mode on the Gemini OpenAI-compatible chat completions endpoint. Verify model availability and costs on your account. See https://ai.google.dev/gemini-api/docs/openai.

The user enables Gemini under Settings for a single analysis. The server requests JSON and validates the response with Zod. It checks quotes against the supplied text. A feature alone does not establish a separate page or screen. The server receives extracted text and source labels. Only text is forwarded to Gemini. Uploaded binaries remain in the browser. On provider, schema or quote failures the interface identifies local fallback. Review API access and spending limits before a public AI deployment. The in-memory throttle is per running instance and resets on restart. It does not enforce a global quota. Enable provider-side quotas and platform limits, or deploy local mode only.

## How it works

- app/workspace.tsx manages input, attachments, a searchable three-column review, linked evidence, the inline editor, manual tasks and exports. The columns stack on narrow screens. State is ephemeral. Reloading loses edits.
- lib/files.ts parses text PDFs page by page with PDF.js, DOCX with Mammoth and plain TXT in the browser. The PDF worker is copied from the installed version by next.config.mjs. Limits are three files, 10 MB each, 50 pages per PDF and 40,000 characters combined. Scanned pages are skipped and legacy .doc files need conversion. Check extracted text before review. Protected, malformed or complex documents may fail.
- lib/engine.ts classifies English text using patterns, checks exclusions and competing dates and generates questions for gaps. It stores exact substrings and character positions. The checklist starts from confirmed positive work only. Exclusions and missing decisions stay separate.
- app/api/review/route.ts validates structured AI responses using Zod and verifies quotes against indexed sources. A matching quote cannot guarantee the interpretation. Reviews can miss details or misread conditions, alternative wording, duplicate quotes or unsupported project types. Human review remains essential.
- Brief fields, questions and checklist are independently editable. Changes to the draft do not rewrite the original review. Document extraction, local review and browser exports require no integration or database.

## Verification

```sh
npm run check
npm test
npm run offline
npm run e2e
npm run build
```

Browser tests use Google Chrome through Playwright. Set BROWSER_CHANNEL to your installed Chromium channel if needed. Set TEST_BUILD=1 for the tests to serve the built Next.js assets via Playwright interception. Alternatively set BASE_URL to test a running server with TEST_BUILD unset. Tests create synthetic documents in memory. They do not require a Gemini key.

## Hackathon disclosure

This build used OpenAI ChatGPT / Codex for research, planning, interface design, implementation, debugging, testing and documentation. Earlier AI-generated screen mockups informed the layout. No previous competition repository was imported. Describe personal contributions accurately before submitting. The optional Gemini integration is inference only. No fine-tuning or real customer training dataset was used. No user interview or live-model accuracy claim is made. See package.json, package-lock.json and THIRD_PARTY.txt for dependencies and notices.

## Suggested Round 3 commitments

1. Extend conflict detection to quantities, priorities and conflicting ownership, with a pair of supporting citations per conflict and regression tests.
2. Build a decision board showing why a question blocks a task, with explicit dependency links and resolved status.
3. Record client replies with evidence, a before/after diff, user confirmation and undo. Keep model evaluation separate from commitments until suitable training data and compute are available.

