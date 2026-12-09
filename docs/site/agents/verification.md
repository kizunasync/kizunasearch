---
title: "Verify an agent-assisted install"
description: "Distinguish a valid configuration, an applied migration and a working search for the intended users."
---

# Verify an agent-assisted install

Use [the setup procedure](/agents/start) to prepare the SQL. Record which project and environment an authorized operator selected. Keep credentials and row contents out of the report.

## Check the plan

Read the CLI’s `version` and `config`. Confirm that every indexed field and every returned field was approved. Compare the field types to the current schema. Check for existing indexes and function names, an explicit `security invoker` clause and a restricted execution grant. Default access should include `authenticated` only.

## Check the installed function

After an authorized deployment, verify the [signature and indexes](/setup/deployment). Run one call as each of two accounts with different row access. Verify a shared match and a restricted match. Include a negative case for unsigned visitors and a type-specific query for each indexed type.

Run [the keyboard checks](/recipes/testing#repeat-the-ui-checks) if the application includes a picker. Check that old results disappear on sign-out.

## Report the outcome

Give the CLI version, migration reference, environment, tests run and any failures or skipped checks. If you only generated SQL, say the migration remains unapplied. A working playground query cannot establish that a customer’s migration ran.
