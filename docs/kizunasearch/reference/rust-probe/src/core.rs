#![forbid(unsafe_code)]
//! Allocation-conscious test planner for one bounded products schema.
use serde_json::Value;

pub(super) fn preview(source: &str) -> Result<String, &'static str> {
    if source.len() > 4096 {
        return Err("TOO_LARGE");
    }
    let spec: Value = serde_json::from_str(source).map_err(|_| "INVALID_JSON")?;
    if spec["version"] != 1 || spec["indexes"].as_array().map(Vec::len) != Some(1) {
        return Err("INVALID_CONFIG");
    }
    let index = &spec["indexes"][0];
    if index["table"] != "public.products" || index["name"] != "products" {
        return Err("UNKNOWN_TABLE");
    }
    let fields = index["search"]
        .as_object()
        .filter(|m| !m.is_empty())
        .ok_or("FIELDS_REQUIRED")?;
    let mut cols = Vec::with_capacity(fields.len());
    for (col, weight) in fields {
        if !matches!(col.as_str(), "name" | "description") {
            return Err("UNKNOWN_COLUMN");
        }
        if !matches!(weight.as_u64(), Some(1..=100)) {
            return Err("INVALID_WEIGHT");
        }
        cols.push(col.as_str());
    }
    Ok(format!(
        "CREATE INDEX products_search ON public.products USING pgroonga ((ARRAY[{}]));",
        cols.join(", ")
    ))
}
