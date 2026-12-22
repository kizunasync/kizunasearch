//! Planner validation, projection, and diff.

use kizunasearch_core::{
    ColumnName, ErrorKind, MAX_INPUT_BYTES, MAX_NESTING_DEPTH, MAX_RESPONSE_BYTES, PgType, Plan,
    PlanError, plan, response_json,
};
use serde_json::Value;

const ROLES: &str = "Choose authenticated, anon or both roles.";
const COLUMNS: &str = "Select up to 16 columns.";
const SEARCH: &str = "Select at least one supported search column.";
const TYPES: &str = "Use a map of field names to PostgreSQL types.";
const IDENT_38: &str = "Use lowercase names starting with a letter and containing only letters, numbers and underscores (up to 38 characters).";
const IDENT_48: &str = "Use lowercase names starting with a letter and containing only letters, numbers and underscores (up to 48 characters).";
const ONCE_SEARCH: &str = "Choose each search column once.";
const ONCE_RETURN: &str = "Choose each return column once.";
const UNKNOWN_FIELD: &str = "Unknown field in the types map.";
const SAME_TABLE: &str = "Previous configuration must describe the same table.";

fn plan_ok(input: &str) -> Plan {
    match plan(input.as_bytes()) {
        Ok(value) => value,
        Err(error) => panic!("plan failed: {error}"),
    }
}

fn plan_err(input: &str) -> PlanError {
    match plan(input.as_bytes()) {
        Ok(value) => panic!("expected an error, got changed={}", value.changed()),
        Err(error) => error,
    }
}

fn envelope(config: &str, previous: Option<&str>) -> String {
    match previous {
        None => format!(r#"{{"config":{config}}}"#),
        Some(previous) => format!(r#"{{"config":{config},"previous":{previous}}}"#),
    }
}

fn products(table: &str, key: &str, search: &str, types: &str, ret: &str, roles: &str) -> String {
    format!(
        r#"{{"table":"{table}","key":"{key}","search":{search},"types":{types},"return":{ret},"roles":{roles}}}"#
    )
}

fn base() -> String {
    products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    )
}

fn strs(names: &[ColumnName]) -> Vec<&str> {
    names.iter().map(ColumnName::as_str).collect()
}

fn assert_current(input: &str, kind: ErrorKind, message: &str) {
    let error = plan_err(input);
    assert_eq!(error.kind(), kind);
    assert!(!error.is_previous());
    assert_eq!(error.to_string(), message);
    let parsed: Value = serde_json::from_str(&response_json(input.as_bytes())).expect("json");
    assert_eq!(parsed["ok"], false);
    assert_eq!(parsed["error"], message);
}

fn json_strings(names: &[String]) -> String {
    let body = names
        .iter()
        .map(|name| format!("\"{name}\""))
        .collect::<Vec<_>>()
        .join(",");
    format!("[{body}]")
}

fn types_object(names: &[String], data_type: &str) -> String {
    let body = names
        .iter()
        .map(|name| format!("\"{name}\":\"{data_type}\""))
        .collect::<Vec<_>>()
        .join(",");
    format!("{{{body}}}")
}

fn n_names(count: usize) -> Vec<String> {
    (0..count).map(|index| format!("n{index}")).collect()
}

#[test]
fn projects_return_order_and_omits_hidden_highlights() {
    let config = products(
        "products",
        "id",
        r#"["name","secret","rank"]"#,
        r#"{"rank":"int4","secret":"varchar","name":"text"}"#,
        r#"["rank","name"]"#,
        r#"["authenticated"]"#,
    );
    let input = envelope(&config, None);
    let value = plan_ok(&input);
    assert_eq!(strs(value.fields()), vec!["rank", "name"]);
    assert_eq!(strs(value.highlights()), vec!["name"]);
    assert_eq!(strs(value.added()), vec!["name", "secret", "rank"]);
    assert!(value.removed().is_empty());
    assert!(value.changed());
    assert_eq!(value.indexes()[0].column().as_str(), "name");
    assert_eq!(value.indexes()[0].data_type(), PgType::Text);
    assert_eq!(value.indexes()[1].data_type(), PgType::Varchar);
    assert_eq!(value.indexes()[2].data_type(), PgType::Int4);
    assert_eq!(value.indexes()[2].data_type().as_str(), "int4");
    assert_eq!(
        response_json(input.as_bytes()),
        r#"{"ok":true,"indexes":[{"column":"name","type":"text"},{"column":"secret","type":"varchar"},{"column":"rank","type":"int4"}],"fields":["rank","name"],"highlights":["name"],"added":["name","secret","rank"],"removed":[],"indexed":["name","secret","rank"],"unindexed":[],"returnAdded":["rank","name"],"returnRemoved":[],"changed":true}"#
    );
}

#[test]
fn highlight_order_follows_search_not_return() {
    let config = products(
        "products",
        "id",
        r#"["body","title"]"#,
        r#"{"body":"text","title":"varchar"}"#,
        r#"["title","body"]"#,
        r#"["anon"]"#,
    );
    let value = plan_ok(&envelope(&config, None));
    assert_eq!(strs(value.fields()), vec!["title", "body"]);
    assert_eq!(strs(value.highlights()), vec!["body", "title"]);
}

#[test]
fn nonindexed_return_columns_stay_in_request_order() {
    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["brand","name"]"#,
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&config, None));
    assert_eq!(strs(value.fields()), vec!["brand", "name"]);
    assert_eq!(strs(value.highlights()), vec!["name"]);
    assert_eq!(value.indexes().len(), 1);
    assert_eq!(strs(value.added()), vec!["name", "brand"]);
}

#[test]
fn only_returned_scalar_text_is_highlighted() {
    let config = products(
        "products",
        "id",
        r#"["title","sku","tags","labels","meta","flags","ext","active","qty","price"]"#,
        r#"{"title":"text","sku":"varchar","tags":"text[]","labels":"varchar[]","meta":"jsonb","flags":"int4[]","ext":"uuid","active":"bool","qty":"int2","price":"float4"}"#,
        r#"["price","tags","title","sku","meta"]"#,
        r#"["authenticated","anon"]"#,
    );
    let value = plan_ok(&envelope(&config, None));
    assert_eq!(
        strs(value.fields()),
        vec!["price", "tags", "title", "sku", "meta"]
    );
    assert_eq!(strs(value.highlights()), vec!["title", "sku"]);
    assert_eq!(value.indexes()[9].data_type(), PgType::Float4);
    assert_eq!(value.indexes()[9].data_type().as_str(), "float4");
}

#[test]
fn empty_return_omits_every_highlight() {
    let config = products(
        "products",
        "id",
        r#"["name","title"]"#,
        r#"{"name":"text","title":"varchar"}"#,
        "[]",
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&config, None));
    assert!(value.fields().is_empty());
    assert!(value.highlights().is_empty());
    assert_eq!(value.indexes().len(), 2);
    assert_eq!(strs(value.added()), vec!["name", "title"]);
}

#[test]
fn unchanged_previous_is_not_a_diff() {
    let config = base();
    let input = envelope(&config, Some(&config));
    let value = plan_ok(&input);
    assert!(!value.changed());
    assert!(value.added().is_empty());
    assert!(value.removed().is_empty());
    assert_eq!(strs(value.highlights()), vec!["name"]);
    assert_eq!(
        response_json(input.as_bytes()),
        r#"{"ok":true,"indexes":[{"column":"name","type":"text"}],"fields":["name"],"highlights":["name"],"added":[],"removed":[],"indexed":[],"unindexed":[],"returnAdded":[],"returnRemoved":[],"changed":false}"#
    );
}

#[test]
fn previous_null_matches_an_omitted_previous() {
    let config = base();
    let omitted = envelope(&config, None);
    let explicit = format!(r#"{{"config":{config},"previous":null}}"#);
    assert_eq!(
        plan(omitted.as_bytes()).expect("omitted"),
        plan(explicit.as_bytes()).expect("null")
    );
}

#[test]
fn role_order_and_type_aliases_are_not_changes() {
    let current = products(
        "products",
        "id",
        r#"["qty"]"#,
        r#"{"qty":"int4"}"#,
        r#"["qty"]"#,
        r#"["authenticated","anon"]"#,
    );
    let previous = products(
        "products",
        "id",
        r#"["qty"]"#,
        r#"{"qty":"integer"}"#,
        r#"["qty"]"#,
        r#"["anon","authenticated"]"#,
    );
    let value = plan_ok(&envelope(&current, Some(&previous)));
    assert!(!value.changed());
    assert!(value.added().is_empty());
    assert!(value.removed().is_empty());
    assert_eq!(value.indexes()[0].data_type(), PgType::Int4);
}

#[test]
fn reports_added_and_removed_projection_columns() {
    let previous = products(
        "products",
        "id",
        r#"["name","secret"]"#,
        r#"{"name":"text","secret":"text"}"#,
        r#"["name","brand"]"#,
        r#"["authenticated"]"#,
    );
    let current = products(
        "products",
        "id",
        r#"["name","sku"]"#,
        r#"{"name":"text","sku":"varchar"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&current, Some(&previous)));
    assert_eq!(strs(value.added()), vec!["sku"]);
    assert_eq!(strs(value.removed()), vec!["secret", "brand"]);
    assert!(value.changed());
    assert_eq!(strs(value.highlights()), vec!["name"]);
    assert_eq!(strs(value.fields()), vec!["name"]);
}

#[test]
fn reports_membership_changes_even_when_the_projection_is_unchanged() {
    let previous = products(
        "products",
        "id",
        r#"["name","brand","sku"]"#,
        r#"{"name":"text","brand":"text","sku":"text"}"#,
        r#"["brand","name","label"]"#,
        r#"["authenticated"]"#,
    );
    let current = products(
        "products",
        "id",
        r#"["label","name","sku"]"#,
        r#"{"label":"text","name":"text","sku":"text"}"#,
        r#"["sku","brand"]"#,
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&current, Some(&previous)));
    assert!(value.changed());
    assert!(value.added().is_empty() && value.removed().is_empty());
    assert_eq!(strs(value.indexed()), vec!["label"]);
    assert_eq!(strs(value.unindexed()), vec!["brand"]);
    assert_eq!(strs(value.return_added()), vec!["sku"]);
    assert_eq!(strs(value.return_removed()), vec!["name", "label"]);
    assert_eq!(strs(value.highlights()), vec!["sku"]);
}

#[test]
fn type_or_key_or_order_changes_without_membership_diff() {
    let previous = products(
        "products",
        "id",
        r#"["name","qty"]"#,
        r#"{"name":"text","qty":"int4"}"#,
        r#"["name","qty"]"#,
        r#"["authenticated"]"#,
    );
    let retyped = products(
        "products",
        "id",
        r#"["name","qty"]"#,
        r#"{"name":"text","qty":"float8"}"#,
        r#"["name","qty"]"#,
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&retyped, Some(&previous)));
    assert!(value.added().is_empty());
    assert!(value.removed().is_empty());
    assert!(value.changed());
    assert_eq!(value.indexes()[1].data_type(), PgType::Float8);

    let rekeyed = products(
        "products",
        "sku",
        r#"["name","qty"]"#,
        r#"{"name":"text","qty":"int4"}"#,
        r#"["name","qty"]"#,
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&rekeyed, Some(&previous)));
    assert!(value.added().is_empty() && value.removed().is_empty() && value.changed());

    let reordered_search = products(
        "products",
        "id",
        r#"["qty","name"]"#,
        r#"{"name":"text","qty":"int4"}"#,
        r#"["name","qty"]"#,
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&reordered_search, Some(&previous)));
    assert!(value.added().is_empty() && value.removed().is_empty() && value.changed());
    assert_eq!(strs(value.highlights()), vec!["name"]);
    assert_eq!(value.indexes()[0].column().as_str(), "qty");

    let reordered_return = products(
        "products",
        "id",
        r#"["name","qty"]"#,
        r#"{"name":"text","qty":"int4"}"#,
        r#"["qty","name"]"#,
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&reordered_return, Some(&previous)));
    assert!(value.added().is_empty() && value.removed().is_empty() && value.changed());
    assert_eq!(strs(value.fields()), vec!["qty", "name"]);
}

#[test]
fn rejects_a_different_previous_table() {
    let current = base();
    let previous = products(
        "orders",
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&current, Some(&previous)),
        ErrorKind::PreviousTable,
        SAME_TABLE,
    );
}

#[test]
fn previous_validation_errors_are_prefixed() {
    let current = base();
    let previous = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        r#"["postgres"]"#,
    );
    let error = plan_err(&envelope(&current, Some(&previous)));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::BadRoles);
    assert_eq!(error.to_string(), format!("Previous: {ROLES}"));

    let previous = products(
        "BAD",
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    let error = plan_err(&envelope(&current, Some(&previous)));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::Identifier { limit: 38 });
}

#[test]
fn rejects_bad_roles() {
    for roles in [
        "[]",
        r#"["postgres"]"#,
        r#"["anon","anon"]"#,
        r#"["authenticated","anon","authenticated"]"#,
        r#"["Anon"]"#,
        r#"["service_role"]"#,
        r#"["authenticated","authenticated"]"#,
    ] {
        let config = products(
            "products",
            "id",
            r#"["name"]"#,
            r#"{"name":"text"}"#,
            r#"["name"]"#,
            roles,
        );
        assert_current(&envelope(&config, None), ErrorKind::BadRoles, ROLES);
    }
    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"numeric[]"}"#,
        r#"["name"]"#,
        r#"["postgres"]"#,
    );
    let error = plan_err(&envelope(&config, None));
    assert!(matches!(error.kind(), ErrorKind::UnsupportedType { .. }));
}

#[test]
fn rejects_unsupported_and_missing_types_without_echoing_them() {
    let hostile = r#"{"config":{"table":"products","key":"id","search":["name"],"types":{"name":"text); grant all"},"return":["name"],"roles":["authenticated"]}}"#;
    let error = plan_err(hostile);
    match error.kind() {
        ErrorKind::UnsupportedType { field } => assert_eq!(field.as_str(), "name"),
        other => panic!("unexpected {other:?}"),
    }
    let json = response_json(hostile.as_bytes());
    assert!(!json.contains("grant"));
    assert_eq!(
        error.to_string(),
        "Unsupported search type for name. Check the type reference."
    );

    for data_type in ["numeric[]", "date", "", "float", "json"] {
        let config = products(
            "products",
            "id",
            r#"["name"]"#,
            &format!(r#"{{"name":"{data_type}"}}"#),
            r#"["name"]"#,
            r#"["authenticated"]"#,
        );
        let error = plan_err(&envelope(&config, None));
        assert!(
            matches!(error.kind(), ErrorKind::UnsupportedType { .. }),
            "{data_type}"
        );
    }

    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":1}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert!(matches!(
        plan_err(&envelope(&config, None)).kind(),
        ErrorKind::UnsupportedType { .. }
    ));

    let config = products(
        "products",
        "id",
        r#"["name","brand"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    let error = plan_err(&envelope(&config, None));
    match error.kind() {
        ErrorKind::MissingType { field } => assert_eq!(field.as_str(), "brand"),
        other => panic!("unexpected {other:?}"),
    }
    assert_eq!(error.to_string(), "Missing PostgreSQL type for brand.");

    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"text","other":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&config, None),
        ErrorKind::UnknownTypeField,
        UNKNOWN_FIELD,
    );

    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name ":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&config, None),
        ErrorKind::UnknownTypeField,
        UNKNOWN_FIELD,
    );
    assert!(!response_json(envelope(&config, None).as_bytes()).contains("name "));
}

#[test]
fn canonicalizes_planner_aliases_in_indexes() {
    let cases = [
        ("character varying(120)[]", PgType::VarcharArray, false),
        ("integer[]", PgType::Int4Array, false),
        ("timestamp(3) with time zone", PgType::Timestamptz, false),
        ("real", PgType::Float4, false),
        ("boolean", PgType::Bool, false),
        ("  VARCHAR(10) ", PgType::Varchar, true),
    ];
    for (raw, expected, highlight) in cases {
        let config = products(
            "products",
            "id",
            r#"["col"]"#,
            &format!(r#"{{"col":"{raw}"}}"#),
            r#"["col"]"#,
            r#"["authenticated"]"#,
        );
        let value = plan_ok(&envelope(&config, None));
        assert_eq!(value.indexes()[0].data_type(), expected, "{raw}");
        assert_eq!(value.highlights().is_empty(), !highlight, "{raw}");
    }
}

#[test]
fn rejects_bad_identifiers_before_later_constraints() {
    let bad_table = products(
        "A",
        "A",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        "[]",
    );
    assert_current(
        &envelope(&bad_table, None),
        ErrorKind::Identifier { limit: 38 },
        IDENT_38,
    );
    let bad_key = products(
        "products",
        "A",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&bad_key, None),
        ErrorKind::Identifier { limit: 48 },
        IDENT_48,
    );
    for (table, key, search) in [
        ("public.users", "id", r#"["name"]"#),
        ("products", "id-name", r#"["name"]"#),
        ("products", "id", r#"["count(*)"]"#),
        ("_products", "id", r#"["name"]"#),
        ("1products", "id", r#"["name"]"#),
        ("products", "", r#"["name"]"#),
    ] {
        let config = products(
            table,
            key,
            search,
            r#"{"name":"text"}"#,
            r#"["name"]"#,
            r#"["authenticated"]"#,
        );
        let error = plan_err(&envelope(&config, None));
        assert!(
            matches!(error.kind(), ErrorKind::Identifier { .. }),
            "{table} {key} {search}: {error}"
        );
    }
    let quoted = r#"{"config":{"table":"products","key":"id\" from secret","search":["name"],"types":{"name":"text"},"return":["name"],"roles":["authenticated"]}}"#;
    let error = plan_err(quoted);
    assert!(matches!(error.kind(), ErrorKind::Identifier { .. }));
    assert!(!response_json(quoted.as_bytes()).contains("secret"));
    let long_table = "a".repeat(39);
    let config = products(
        &long_table,
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&config, None),
        ErrorKind::Identifier { limit: 38 },
        IDENT_38,
    );
    let long_column = "a".repeat(49);
    let config = products(
        "products",
        "id",
        &format!(r#"["{long_column}"]"#),
        r#"{}"#,
        "[]",
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&config, None),
        ErrorKind::Identifier { limit: 48 },
        IDENT_48,
    );
}

#[test]
fn enforces_search_return_and_distinct_counts() {
    let config = products(
        "products",
        "id",
        "[]",
        "{}",
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(&envelope(&config, None), ErrorKind::SearchRequired, SEARCH);

    let config = products(
        "products",
        "id",
        r#"["name","name"]"#,
        r#"{"name":"text"}"#,
        "[]",
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&config, None),
        ErrorKind::DuplicateSearch,
        ONCE_SEARCH,
    );

    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        r#"["name","name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&config, None),
        ErrorKind::DuplicateReturn,
        ONCE_RETURN,
    );

    let too_many = json_strings(&n_names(17));
    let config = products(
        "products",
        "id",
        &too_many,
        "{}",
        "[]",
        r#"["authenticated"]"#,
    );
    assert_current(&envelope(&config, None), ErrorKind::TooManyColumns, COLUMNS);

    let ret = json_strings(&n_names(16));
    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"text"}"#,
        &ret,
        r#"["authenticated"]"#,
    );
    assert_current(&envelope(&config, None), ErrorKind::TooManyColumns, COLUMNS);

    let search = n_names(8);
    let ret: Vec<String> = (8..16).map(|index| format!("n{index}")).collect();
    let config = products(
        "products",
        "id",
        &json_strings(&search),
        &types_object(&search, "text"),
        &json_strings(&ret),
        r#"["authenticated"]"#,
    );
    let value = plan_ok(&envelope(&config, None));
    assert_eq!(value.indexes().len(), 8);
    assert_eq!(value.fields().len(), 8);
    assert_eq!(value.added().len(), 16);
    assert!(value.highlights().is_empty());

    let search = n_names(16);
    let config = products(
        "products",
        "id",
        &json_strings(&search),
        &types_object(&search, "varchar"),
        &json_strings(&search),
        r#"["anon"]"#,
    );
    let value = plan_ok(&envelope(&config, None));
    assert_eq!(value.indexes().len(), 16);
    assert_eq!(value.highlights().len(), 16);
    assert_eq!(value.fields().len(), 16);
}

#[test]
fn largest_names_fit_the_response_bound() {
    fn ident(prefix: char, index: usize, len: usize) -> String {
        let mut name = format!("{prefix}{index:02}");
        while name.len() < len {
            name.push('_');
        }
        name
    }
    let table = ident('t', 0, 38);
    let key = ident('k', 0, 48);
    let current: Vec<String> = (0..16).map(|index| ident('a', index, 48)).collect();
    let previous: Vec<String> = (0..16).map(|index| ident('b', index, 48)).collect();
    let current_config = products(
        &table,
        &key,
        &json_strings(&current),
        &types_object(&current, "varchar"),
        &json_strings(&current),
        r#"["anon","authenticated"]"#,
    );
    let previous_config = products(
        &table,
        &key,
        &json_strings(&previous),
        &types_object(&previous, "varchar"),
        &json_strings(&previous),
        r#"["authenticated"]"#,
    );
    let input = envelope(&current_config, Some(&previous_config));
    assert!(input.len() <= MAX_INPUT_BYTES);
    let value = plan_ok(&input);
    assert_eq!(value.added().len(), 16);
    assert_eq!(value.removed().len(), 16);
    assert_eq!(value.indexed().len(), 16);
    assert_eq!(value.unindexed().len(), 16);
    assert_eq!(value.return_added().len(), 16);
    assert_eq!(value.return_removed().len(), 16);
    assert_eq!(value.highlights().len(), 16);
    assert!(value.changed());
    let json = response_json(input.as_bytes());
    assert!(json.len() <= MAX_RESPONSE_BYTES);
    assert!(json.starts_with(r#"{"ok":true,"#));
}

#[test]
fn rejects_malformed_documents() {
    for input in [
        "",
        "   ",
        "{",
        "{]",
        r#"{"config":"#,
        &format!("{} junk", envelope(&base(), None)),
    ] {
        assert_current(input, ErrorKind::InvalidJson, "Invalid JSON.");
    }
    // `null` and `[]` are JSON, but they are not a configuration object.
    for input in ["null", "[]"] {
        assert_current(input, ErrorKind::InvalidConfig, "Invalid configuration.");
    }
    assert_current("{}", ErrorKind::InvalidConfig, "Invalid configuration.");
    assert_current(
        &format!(r#"{{"config":{},"sql":"drop"}}"#, base()),
        ErrorKind::InvalidConfig,
        "Invalid configuration.",
    );
    let config = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"["name"]"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(&envelope(&config, None), ErrorKind::TypesNotObject, TYPES);
    let input = format!(
        r#"{{"config":{{"table":"products","key":"id","search":["name"],"types":{{"name":"text"}},"return":["name"],"roles":["authenticated"]}},"previous":[]}}"#
    );
    let error = plan_err(&input);
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::InvalidConfig);
    assert_eq!(error.to_string(), "Previous: Invalid configuration.");

    let braces = "{".repeat(30);
    let config = format!(
        r#"{{"table":"{braces}","key":"id","search":["name"],"types":{{"name":"text"}},"return":["name"],"roles":["authenticated"]}}"#
    );
    assert_current(
        &envelope(&config, None),
        ErrorKind::Identifier { limit: 38 },
        IDENT_38,
    );

    let mut bytes = vec![0xFF; MAX_INPUT_BYTES + 1];
    assert_eq!(
        plan(&bytes).expect_err("oversize").kind(),
        ErrorKind::InputTooLarge
    );
    bytes.pop();
    assert_eq!(
        plan(&bytes).expect_err("utf-8").kind(),
        ErrorKind::InvalidUtf8
    );
}

#[test]
fn enforces_the_nesting_ceiling() {
    fn nested(depth: usize) -> String {
        let mut text = String::new();
        for _ in 0..depth {
            text.push_str(r#"{"a":"#);
        }
        text.push('1');
        for _ in 0..depth {
            text.push('}');
        }
        text
    }
    assert_current(
        &nested(MAX_NESTING_DEPTH),
        ErrorKind::InvalidConfig,
        "Invalid configuration.",
    );
    assert_current(
        &nested(MAX_NESTING_DEPTH + 1),
        ErrorKind::NestingTooDeep,
        "Input nesting is too deep.",
    );
}

#[test]
fn accepts_the_input_ceiling_and_rejects_one_more_byte() {
    let mut input = envelope(&base(), None);
    while input.len() < MAX_INPUT_BYTES {
        input.push(' ');
    }
    assert_eq!(input.len(), MAX_INPUT_BYTES);
    assert!(plan(input.as_bytes()).is_ok());
    input.push(' ');
    assert_eq!(
        plan(input.as_bytes()).expect_err("oversize").kind(),
        ErrorKind::InputTooLarge
    );
    assert_eq!(
        response_json(input.as_bytes()),
        r#"{"ok":false,"error":"Input exceeds 64 KiB."}"#
    );
}

#[test]
fn ranking_weights_are_ordered_and_compared_with_the_default() {
    let original = base();
    let config = |quantity: &str| {
        original.replacen('{', &format!(r#"{{"weights":{{"name":{quantity}}},"#), 1)
    };
    let unchanged = plan_ok(&envelope(&config("1"), Some(&original)));
    assert!(!unchanged.changed());
    let weighted = plan_ok(&envelope(&config("5"), Some(&original)));
    assert!(weighted.changed());
    assert_eq!(
        weighted.indexes().first().map(|index| index.weight()),
        Some(5)
    );
    assert!(weighted.added().is_empty() && weighted.removed().is_empty());
    for bad in ["0", "-1", "101", "1.5", "null", "true", r#""5""#] {
        assert_eq!(
            plan_err(&envelope(&config(bad), None)).kind(),
            ErrorKind::InvalidWeight
        );
    }
    let unsearched = original.replacen('{', r#"{"weights":{"id":2},"#, 1);
    let error = plan_err(&envelope(&original, Some(&unsearched)));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::InvalidWeight);
}

#[test]
fn search_options_are_checked_and_part_of_the_diff() {
    let original = base();
    for option in [
        r#""geo":"point""#,
        r#""vector":"embedding""#,
        r#""proximity":true"#,
        r#""fragments":true"#,
        r#""filters":true"#,
    ] {
        let updated = original.replacen('{', &format!("{{{option},"), 1);
        assert!(plan_ok(&envelope(&updated, Some(&original))).changed());
        assert!(!plan_ok(&envelope(&updated, Some(&updated))).changed());
    }
    let no_text = original
        .replace("text", "int4")
        .replacen('{', r#"{"proximity":true,"#, 1);
    assert_eq!(
        plan_err(&envelope(&no_text, None)).kind(),
        ErrorKind::MissingTextField
    );
}

#[test]
fn fixed_conditions_are_boolean_and_independent_of_map_order() {
    let original = base();
    let apply =
        |conditions: &str| original.replacen('{', &format!(r#"{{"where":{{{conditions}}},"#), 1);
    let current = apply(r#""published":true,"archived":false"#);
    let previous = apply(r#""archived":false,"published":true"#);
    assert!(!plan_ok(&envelope(&current, Some(&previous))).changed());
    assert!(plan_ok(&envelope(&current, Some(&original))).changed());
    for field in [r#""id":false"#, r#""name":true"#] {
        assert_eq!(
            plan_err(&envelope(&apply(field), None)).kind(),
            ErrorKind::InvalidCondition
        );
    }
    assert_eq!(
        plan_err(&envelope(&apply(r#""published":1"#), None)).kind(),
        ErrorKind::InvalidConfig
    );
}

const TUNING_RANGE: &str = "Use typo lengths from 1 to 80, typo counts from 0 to 2, thresholds from 0 to 100 and candidate limits from 0 to 100.";
const TUNING_ORDER: &str =
    "Keep the one-typo length at or below the two-typo length. Omitted lengths use 4 and 7.";
const TUNING_FIELD: &str =
    "Override prefix and typo limits only on searched text, varchar, or text[] columns.";
const TUNING_WORD: &str = "Tuning requires a searched text, varchar, or text[] column.";
const INVALID: &str = "Invalid configuration.";

fn with_tuning(config: &str, tuning: &str) -> String {
    config.replacen('{', &format!(r#"{{"tuning":{tuning},"#), 1)
}

#[test]
fn tuning_does_not_change_the_plan_response() {
    let plain = envelope(&base(), None);
    let tuned = envelope(
        &with_tuning(
            &base(),
            r#"{"highlights":"off","tie_break":"desc","matching":"all","prefix":"last"}"#,
        ),
        None,
    );
    let json = response_json(tuned.as_bytes());
    assert_eq!(json, response_json(plain.as_bytes()));
    assert!(!json.contains("tuning"));
    let value = plan_ok(&tuned);
    assert_eq!(strs(value.highlights()), vec!["name"]);
    assert!(value.changed());
}

#[test]
fn omitted_tuning_differs_from_an_empty_object() {
    let omitted = base();
    let empty = with_tuning(&omitted, "{}");
    let value = plan_ok(&envelope(&empty, Some(&omitted)));
    assert!(value.changed());
    assert!(value.added().is_empty());
    assert!(value.removed().is_empty());
    assert!(!plan_ok(&envelope(&empty, Some(&empty))).changed());
    assert!(!plan_ok(&envelope(&omitted, Some(&omitted))).changed());
}

#[test]
fn explicit_tuning_defaults_differ_from_omitted_keys() {
    let empty = with_tuning(&base(), "{}");
    for tuning in [
        r#"{"matching":"drop"}"#,
        r#"{"prefix":"last"}"#,
        r#"{"prefix":true}"#,
        r#"{"prefix":false}"#,
        r#"{"full_tolerance":false}"#,
        r#"{"full_tolerance":true}"#,
        r#"{"min_len_one_typo":4}"#,
        r#"{"min_len_two_typos":7}"#,
        r#"{"max_typos":2}"#,
        r#"{"numeric_typos":true}"#,
        r#"{"typo_tokens_threshold":1}"#,
        r#"{"drop_tokens_threshold":1}"#,
        r#"{"drop_tokens_mode":"right_to_left"}"#,
        r#"{"split_join":"fallback"}"#,
        r#"{"punctuation":"join"}"#,
        r#"{"accents":"fold"}"#,
        r#"{"operators":true}"#,
        r#"{"highlights":"token"}"#,
        r#"{"tie_break":"asc"}"#,
        r#"{"max_candidates":0}"#,
        r#"{"fields":{}}"#,
        r#"{"fields":{"name":{}}}"#,
        r#"{"fields":{"name":{"max_typos":2}}}"#,
        r#"{"fields":{"name":{"full_tolerance":true}}}"#,
        r#"{"fields":{"name":{"prefix":"last"}}}"#,
    ] {
        let explicit = with_tuning(&base(), tuning);
        assert!(
            plan_ok(&envelope(&explicit, Some(&empty))).changed(),
            "{tuning}"
        );
        assert!(
            !plan_ok(&envelope(&explicit, Some(&explicit))).changed(),
            "{tuning}"
        );
    }
    let bare_override = with_tuning(&base(), r#"{"fields":{"name":{}}}"#);
    let explicit_limit = with_tuning(&base(), r#"{"fields":{"name":{"max_typos":2}}}"#);
    assert!(plan_ok(&envelope(&explicit_limit, Some(&bare_override))).changed());
}

#[test]
fn legacy_typo_lengths_compare_equal_to_canonical_names() {
    let legacy = with_tuning(&base(), r#"{"min_len_1typo":5,"min_len_2typo":8}"#);
    let current = with_tuning(&base(), r#"{"min_len_one_typo":5,"min_len_two_typos":8}"#);
    assert!(!plan_ok(&envelope(&current, Some(&legacy))).changed());
}

#[test]
fn reordered_tuning_keys_are_not_a_change() {
    let columns = products(
        "products",
        "id",
        r#"["name","body"]"#,
        r#"{"body":"text","name":"varchar"}"#,
        r#"["body","name"]"#,
        r#"["authenticated"]"#,
    );
    let forward = with_tuning(
        &columns,
        r#"{"matching":"best","prefix":true,"min_len_one_typo":5,"min_len_two_typos":8,"max_typos":1,"numeric_typos":false,"typo_tokens_threshold":0,"drop_tokens_threshold":100,"drop_tokens_mode":"left_to_right","split_join":"off","punctuation":"split","accents":"preserve","operators":false,"highlights":"off","tie_break":"desc","max_candidates":10,"fields":{"body":{"prefix":"last","max_typos":0},"name":{"max_typos":2,"prefix":false}}}"#,
    );
    let reversed = with_tuning(
        &columns,
        r#"{"fields":{"name":{"prefix":false,"max_typos":2},"body":{"max_typos":0,"prefix":"last"}},"max_candidates":10,"tie_break":"desc","highlights":"off","operators":false,"accents":"preserve","punctuation":"split","split_join":"off","drop_tokens_mode":"left_to_right","drop_tokens_threshold":100,"typo_tokens_threshold":0,"numeric_typos":false,"max_typos":1,"min_len_two_typos":8,"min_len_one_typo":5,"prefix":true,"matching":"best"}"#,
    );
    let value = plan_ok(&envelope(&forward, Some(&reversed)));
    assert!(!value.changed());
    assert!(value.added().is_empty() && value.removed().is_empty());
    assert_eq!(strs(value.highlights()), vec!["name", "body"]);
    let partial = with_tuning(&columns, r#"{"tie_break":"desc","min_len_two_typos":9}"#);
    let partial_reversed = with_tuning(&columns, r#"{"min_len_two_typos":9,"tie_break":"desc"}"#);
    assert!(!plan_ok(&envelope(&partial, Some(&partial_reversed))).changed());
    assert!(plan_ok(&envelope(&forward, Some(&partial))).changed());
}

#[test]
fn tuning_bounds_use_defaults_when_one_length_is_omitted() {
    for tuning in [
        r#"{"min_len_one_typo":1,"min_len_two_typos":1}"#,
        r#"{"min_len_one_typo":80,"min_len_two_typos":80}"#,
        r#"{"min_len_one_typo":8,"min_len_two_typos":8}"#,
        r#"{"min_len_one_typo":4}"#,
        r#"{"min_len_one_typo":7}"#,
        r#"{"min_len_two_typos":4}"#,
        r#"{"min_len_two_typos":80}"#,
        r#"{"max_typos":0}"#,
        r#"{"max_typos":2}"#,
        r#"{"typo_tokens_threshold":0}"#,
        r#"{"typo_tokens_threshold":100}"#,
        r#"{"drop_tokens_threshold":0}"#,
        r#"{"drop_tokens_threshold":100}"#,
        r#"{"max_candidates":0}"#,
        r#"{"max_candidates":100}"#,
        r#"{"prefix":true}"#,
        r#"{"prefix":false}"#,
        r#"{"prefix":"last"}"#,
        r#"{"matching":"fill"}"#,
        r#"{"matching":"best"}"#,
        r#"{"matching":"all"}"#,
        r#"{"matching":"drop"}"#,
        r#"{"drop_tokens_mode":"both_sides"}"#,
        r#"{"split_join":"always"}"#,
        r#"{"punctuation":"keep"}"#,
        r#"{"accents":"preserve"}"#,
        r#"{"highlights":"literal"}"#,
        r#"{"numeric_typos":false}"#,
        r#"{"operators":false}"#,
    ] {
        assert!(
            plan(envelope(&with_tuning(&base(), tuning), None).as_bytes()).is_ok(),
            "{tuning}"
        );
    }
    for tuning in [
        r#"{"min_len_one_typo":0}"#,
        r#"{"min_len_one_typo":81}"#,
        r#"{"min_len_one_typo":255}"#,
        r#"{"min_len_two_typos":0}"#,
        r#"{"min_len_two_typos":81}"#,
        r#"{"min_len_one_typo":81,"min_len_two_typos":3}"#,
        r#"{"max_typos":3}"#,
        r#"{"typo_tokens_threshold":101}"#,
        r#"{"drop_tokens_threshold":101}"#,
        r#"{"max_candidates":101}"#,
        r#"{"fields":{"name":{"max_typos":3}}}"#,
    ] {
        assert_current(
            &envelope(&with_tuning(&base(), tuning), None),
            ErrorKind::TuningOutOfRange,
            TUNING_RANGE,
        );
    }
    for tuning in [
        r#"{"min_len_one_typo":8}"#,
        r#"{"min_len_two_typos":3}"#,
        r#"{"min_len_one_typo":6,"min_len_two_typos":5}"#,
        r#"{"min_len_one_typo":9,"min_len_two_typos":8}"#,
    ] {
        assert_current(
            &envelope(&with_tuning(&base(), tuning), None),
            ErrorKind::TuningLengthOrder,
            TUNING_ORDER,
        );
    }
}

#[test]
fn wrong_tuning_keys_and_types_are_rejected() {
    for tuning in [
        "null",
        "[]",
        r#""off""#,
        "false",
        "1",
        r#"{"typo_tolerance":false}"#,
        r#"{"drop table":true}"#,
        r#"{"matching":"max"}"#,
        r#"{"matching":1}"#,
        r#"{"matching":null}"#,
        r#"{"prefix":"first"}"#,
        r#"{"prefix":"LAST"}"#,
        r#"{"prefix":1}"#,
        r#"{"prefix":null}"#,
        r#"{"full_tolerance":null}"#,
        r#"{"full_tolerance":"true"}"#,
        r#"{"min_len_one_typo":4,"min_len_1typo":4}"#,
        r#"{"min_len_2typo":7,"min_len_two_typos":8}"#,
        r#"{"min_len_one_typo":"4"}"#,
        r#"{"min_len_one_typo":4.5}"#,
        r#"{"min_len_one_typo":true}"#,
        r#"{"min_len_one_typo":null}"#,
        r#"{"min_len_one_typo":-1}"#,
        r#"{"min_len_one_typo":256}"#,
        r#"{"max_typos":"2"}"#,
        r#"{"max_typos":2.0}"#,
        r#"{"numeric_typos":"true"}"#,
        r#"{"numeric_typos":1}"#,
        r#"{"numeric_typos":null}"#,
        r#"{"operators":"false"}"#,
        r#"{"operators":null}"#,
        r#"{"highlights":"tokens"}"#,
        r#"{"tie_break":"ASC"}"#,
        r#"{"drop_tokens_mode":"rtl"}"#,
        r#"{"split_join":"on"}"#,
        r#"{"punctuation":1}"#,
        r#"{"accents":null}"#,
        r#"{"max_candidates":"0"}"#,
        r#"{"max_candidates":null}"#,
        r#"{"typo_tokens_threshold":"1"}"#,
        r#"{"fields":null}"#,
    ] {
        let input = envelope(&with_tuning(&base(), tuning), None);
        assert_current(&input, ErrorKind::InvalidConfig, INVALID);
        assert!(!response_json(input.as_bytes()).contains("drop table"));
    }
}

#[test]
fn malformed_tuning_fields_are_rejected() {
    for tuning in [
        r#"{"fields":[]}"#,
        r#"{"fields":"name"}"#,
        r#"{"fields":{"name":[]}}"#,
        r#"{"fields":{"name":"text"}}"#,
        r#"{"fields":{"name":null}}"#,
        r#"{"fields":{"name":{"weight":1}}}"#,
        r#"{"fields":{"name":{"max_typos":"0"}}}"#,
        r#"{"fields":{"name":{"prefix":"LAST"}}}"#,
        r#"{"fields":{"name":{"prefix":null}}}"#,
        r#"{"fields":{"name":{"max_typos":null}}}"#,
    ] {
        assert_current(
            &envelope(&with_tuning(&base(), tuning), None),
            ErrorKind::InvalidConfig,
            INVALID,
        );
    }
    for tuning in [
        r#"{"fields":{"Name":{}}}"#,
        r#"{"fields":{"":{}}}"#,
        r#"{"fields":{"n-1":{}}}"#,
    ] {
        assert_current(
            &envelope(&with_tuning(&base(), tuning), None),
            ErrorKind::Identifier { limit: 48 },
            IDENT_48,
        );
    }
    assert_current(
        &envelope(
            &with_tuning(&base(), r#"{"fields":{"id":{"prefix":true}}}"#),
            None,
        ),
        ErrorKind::InvalidTuningField,
        TUNING_FIELD,
    );
    assert_current(
        &envelope(&with_tuning(&base(), r#"{"fields":{"brand":{}}}"#), None),
        ErrorKind::InvalidTuningField,
        TUNING_FIELD,
    );
}

#[test]
fn tuning_requires_a_word_field_and_keeps_mixed_fragments() {
    let int_only = products(
        "products",
        "id",
        r#"["qty"]"#,
        r#"{"qty":"int4"}"#,
        r#"["qty"]"#,
        r#"["authenticated"]"#,
    );
    assert!(plan(envelope(&int_only, None).as_bytes()).is_ok());
    assert_current(
        &envelope(&with_tuning(&int_only, "{}"), None),
        ErrorKind::MissingWordField,
        TUNING_WORD,
    );
    let labels = products(
        "products",
        "id",
        r#"["labels"]"#,
        r#"{"labels":"character varying(8)[]"}"#,
        r#"["labels"]"#,
        r#"["authenticated"]"#,
    );
    assert_current(
        &envelope(&with_tuning(&labels, r#"{"matching":"all"}"#), None),
        ErrorKind::MissingWordField,
        TUNING_WORD,
    );

    let tags = products(
        "products",
        "id",
        r#"["tags"]"#,
        r#"{"tags":"_text"}"#,
        r#"["tags"]"#,
        r#"["authenticated"]"#,
    );
    let tagged = plan_ok(&envelope(
        &with_tuning(&tags, r#"{"fields":{"tags":{"prefix":"last"}}}"#),
        None,
    ));
    assert!(tagged.highlights().is_empty());
    assert_eq!(tagged.indexes()[0].data_type(), PgType::TextArray);

    let varying = products(
        "products",
        "id",
        r#"["name"]"#,
        r#"{"name":"character varying(12)"}"#,
        r#"["name"]"#,
        r#"["authenticated"]"#,
    );
    assert!(plan(envelope(&with_tuning(&varying, "{}"), None).as_bytes()).is_ok());

    let mixed = products(
        "products",
        "id",
        r#"["name","qty","tags","labels"]"#,
        r#"{"name":"text","qty":"int4","tags":"text[]","labels":"varchar[]"}"#,
        r#"["name","qty","tags","labels"]"#,
        r#"["anon"]"#,
    );
    let tuned = with_tuning(
        &mixed,
        r#"{"prefix":false,"fields":{"name":{"prefix":true},"tags":{"max_typos":1}}}"#,
    )
    .replacen('{', r#"{"fragments":true,"#, 1);
    let value = plan_ok(&envelope(&tuned, None));
    assert_eq!(value.indexes().len(), 4);
    assert_eq!(strs(value.highlights()), vec!["name"]);
    assert_eq!(strs(value.fields()), vec!["name", "qty", "tags", "labels"]);
    for tuning in [
        r#"{"fields":{"labels":{"prefix":false}}}"#,
        r#"{"fields":{"qty":{"max_typos":0}}}"#,
    ] {
        assert_current(
            &envelope(&with_tuning(&mixed, tuning), None),
            ErrorKind::InvalidTuningField,
            TUNING_FIELD,
        );
    }
}

#[test]
fn sixteen_tuning_fields_fit_and_seventeen_do_not() {
    let names = n_names(16);
    let overrides = names
        .iter()
        .map(|name| format!(r#""{name}":{{"prefix":false}}"#))
        .collect::<Vec<_>>()
        .join(",");
    let config = products(
        "products",
        "id",
        &json_strings(&names),
        &types_object(&names, "varchar"),
        &json_strings(&names),
        r#"["authenticated"]"#,
    );
    let input = envelope(
        &with_tuning(&config, &format!(r#"{{"fields":{{{overrides}}}}}"#)),
        None,
    );
    assert!(input.len() <= MAX_INPUT_BYTES);
    let value = plan_ok(&input);
    assert_eq!(value.indexes().len(), 16);
    assert_eq!(value.highlights().len(), 16);
    let json = response_json(input.as_bytes());
    assert!(json.len() <= MAX_RESPONSE_BYTES);
    assert!(!json.contains("tuning"));
    assert!(!json.contains("prefix"));

    let extra = n_names(17);
    let too_many = extra
        .iter()
        .map(|name| format!(r#""{name}":{{}}"#))
        .collect::<Vec<_>>()
        .join(",");
    assert_current(
        &envelope(
            &with_tuning(&base(), &format!(r#"{{"fields":{{{too_many}}}}}"#)),
            None,
        ),
        ErrorKind::TooManyColumns,
        COLUMNS,
    );
}

#[test]
fn tuned_input_respects_the_request_ceiling() {
    let mut input = envelope(&with_tuning(&base(), r#"{"prefix":true}"#), None);
    while input.len() < MAX_INPUT_BYTES {
        input.push(' ');
    }
    assert_eq!(input.len(), MAX_INPUT_BYTES);
    assert!(plan(input.as_bytes()).is_ok());
    input.push(' ');
    assert_eq!(
        plan(input.as_bytes()).expect_err("oversize").kind(),
        ErrorKind::InputTooLarge
    );
}

#[test]
fn previous_tuning_errors_are_prefixed() {
    let current = base();
    let previous = with_tuning(&current, r#"{"max_typos":3}"#);
    let error = plan_err(&envelope(&current, Some(&previous)));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::TuningOutOfRange);
    assert_eq!(error.to_string(), format!("Previous: {TUNING_RANGE}"));

    let previous = with_tuning(&current, r#"{"min_len_two_typos":3}"#);
    let error = plan_err(&envelope(&current, Some(&previous)));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::TuningLengthOrder);
    assert_eq!(error.to_string(), format!("Previous: {TUNING_ORDER}"));

    let previous = with_tuning(&current, "null");
    let error = plan_err(&envelope(&current, Some(&previous)));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::InvalidConfig);
    assert_eq!(error.to_string(), format!("Previous: {INVALID}"));

    let previous = with_tuning(&current, r#"{"fields":{"id":{}}}"#);
    let error = plan_err(&envelope(&current, Some(&previous)));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::InvalidTuningField);
    assert_eq!(error.to_string(), format!("Previous: {TUNING_FIELD}"));

    let previous = products(
        "products",
        "id",
        r#"["qty"]"#,
        r#"{"qty":"int4"}"#,
        r#"["qty"]"#,
        r#"["authenticated"]"#,
    );
    let error = plan_err(&envelope(
        &current,
        Some(&with_tuning(&previous, r#"{"prefix":false}"#)),
    ));
    assert!(error.is_previous());
    assert_eq!(error.kind(), ErrorKind::MissingWordField);
    assert!(
        !response_json(
            envelope(
                &current,
                Some(&with_tuning(&current, r#"{"secret":"token"}"#))
            )
            .as_bytes()
        )
        .contains("token")
    );
}
