export const setupPrompt = `Add search to my app with KizunaSearch and my existing Supabase client.

Read the KizunaSearch guide at https://search.kizunasync.com/agents/start and the project's KizunaSearch skill. If the skill is missing, check the source at https://search.kizunasync.com/.well-known/skills/kizunasearch/SKILL.md and suggest “npx skills add https://search.kizunasync.com --skill kizunasearch” after verifying its contents. Check the installed CLI version and use its offline manual with “kizunasearch docs read agents/start”. If the CLI is missing, tell me which release you need. Never request secrets in chat.

Find the app’s search UI and inspect the schema through an approved read-only connection or a schema export. Confirm the target project and table. Suggest which columns to search and which fields to return. Explain who can see the results under the current row policies.

Generate a reviewable migration using the CLI in JSON mode. Show me the SQL, permissions and index cost before applying anything. Keep existing access rules. Wait for my approval before making database changes.

Use my framework and signed-in session to build the search UI. Include loading, empty and error states. After installation, test a real match, a misspelling and a row the caller cannot read. Report what you verified and what still needs access.`

export const reviewPrompt = `Review the proposed KizunaSearch migration for my Supabase project without running it. Compare the table, primary key, field types, roles and selected fields against my approved schema export. Flag private values exposed by matches, highlights or facets. Check that both functions run as the caller, describe index build costs and give me a test plan for two accounts. Do not change any grants, policies, tables or data.`

export const appPrompt = `Connect this app to the installed KizunaSearch function. Use the existing signed-in Supabase client. Confirm the function name, query parameters and returned fields from the approved migration. Use the KizunaSearch adapter when my project already has it, otherwise use the native Supabase RPC. Keep server order, cancel stale requests, show loading, retry and empty states, and render highlighted text without HTML injection. Test with a visible row and a restricted row. Do not change the database.`
