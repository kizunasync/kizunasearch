---
title: "Search built for Supabase"
description: "Configure full-text search on your Supabase tables. Try the playground, choose columns in Studio or generate SQL with the KizunaSearch CLI."
home: true
---

## What should your users be able to find?

Try a query your customers might type. The examples below show which settings to use for typos, price limits and nearby places. If you’re new to KizunaSearch, [see how it works with Supabase](/intro).

| What someone types | What the app should do | How to set it up |
| --- | --- | --- |
| “wire hdpones” | Find Wireless Headphones and highlight the letters the shopper typed. | Turn on [partial words](/search/matching) for short labels. |
| “guitar” with a $100 budget | Hide more expensive products before choosing the first five results. | Add a [price range](/search/filters) and [page the results](/search/pages). |
| “coffee shop” | Find those words next to each other in a place name. | Choose a [maximum word gap](/search/proximity) for the title. |
| “late night jazz” | Suggest a place that stays open late within a kilometre of the visitor. | Try the [café map](/examples/places), then combine [vectors](/search/hybrid) and [distance](/search/geo). |
