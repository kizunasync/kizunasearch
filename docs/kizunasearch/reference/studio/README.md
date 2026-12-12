# KizunaSearch dashboard preview

Use the sample project to select tables and columns, change matching and access rules, and download a proposed `kizunasearch.jsonc` file. Changes stay in memory until you reload or reset the preview. This sample has no OAuth connection, API credentials or database access.

Open `kizunasearch-dashboard.html` for the standalone preview. To work on the Vue source, use Node.js 22.12 or later and run `npm ci` followed by `npm run dev`. Run `npm run build` for a static deployment.

A connected version would replace the sample tables with the schema returned by the Rust API. The server would check the live project and generate a plan for the owner to review.
