//! Request validation, projection, and diff.

use std::collections::BTreeMap;

use serde::Deserialize;
use serde::Serialize;
use serde_json::Value;

use crate::error::{ErrorKind, FALLBACK_JSON, PlanError};
use crate::name::{ColumnName, TableName};
use crate::pgtype::{PgType, canonical_type};
use crate::tuning::{self, RawTuning, Slot};
use crate::{MAX_COLUMNS, MAX_INPUT_BYTES, MAX_NESTING_DEPTH, MAX_RESPONSE_BYTES};

/// One search index in search-column order.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[must_use]
pub struct Index {
    column: ColumnName,
    data_type: PgType,
    weight: u8,
}

impl Index {
    /// Search column this index covers.
    #[must_use]
    pub fn column(&self) -> &ColumnName {
        &self.column
    }

    /// Relative contribution when this column matches a query.
    #[must_use]
    pub fn weight(self) -> u8 {
        self.weight
    }

    /// Canonical PostgreSQL type of the search column.
    #[must_use]
    pub fn data_type(self) -> PgType {
        self.data_type
    }
}

/// Projection and diff for one accepted configuration.
///
/// # Allocation
///
/// Owns at most [`MAX_COLUMNS`](crate::MAX_COLUMNS) names in each list.
#[derive(Clone, Debug, Eq, PartialEq)]
#[must_use]
pub struct Plan {
    indexes: Vec<Index>,
    fields: Vec<ColumnName>,
    highlights: Vec<ColumnName>,
    added: Vec<ColumnName>,
    removed: Vec<ColumnName>,
    indexed: Vec<ColumnName>,
    unindexed: Vec<ColumnName>,
    return_added: Vec<ColumnName>,
    return_removed: Vec<ColumnName>,
    changed: bool,
}

impl Plan {
    /// Search indexes in search-column order.
    #[must_use]
    pub fn indexes(&self) -> &[Index] {
        &self.indexes
    }

    /// Return columns in the requested order.
    #[must_use]
    pub fn fields(&self) -> &[ColumnName] {
        &self.fields
    }

    /// Scalar `text` and `varchar` search columns that this draft also returns.
    ///
    /// A searched text column omitted from `return` is hidden and is left out.
    /// Non-scalar search types never produce highlight positions.
    #[must_use]
    pub fn highlights(&self) -> &[ColumnName] {
        &self.highlights
    }

    /// Columns present in this draft's projection and absent from the previous one.
    ///
    /// Projection order is search columns, then return columns that are not
    /// searched. Without a previous draft, every current projection column is added.
    #[must_use]
    pub fn added(&self) -> &[ColumnName] {
        &self.added
    }

    /// Columns present in the previous projection and absent from this draft.
    #[must_use]
    pub fn removed(&self) -> &[ColumnName] {
        &self.removed
    }

    /// Newly searchable columns in the current search order.
    #[must_use]
    pub fn indexed(&self) -> &[ColumnName] {
        &self.indexed
    }

    /// Columns that stop matching queries, in the previous search order.
    #[must_use]
    pub fn unindexed(&self) -> &[ColumnName] {
        &self.unindexed
    }

    /// Fields each hit gains, including columns that were already searchable.
    #[must_use]
    pub fn return_added(&self) -> &[ColumnName] {
        &self.return_added
    }

    /// Fields each hit loses, including columns that remain searchable.
    #[must_use]
    pub fn return_removed(&self) -> &[ColumnName] {
        &self.return_removed
    }

    /// Whether this draft differs from the previous one.
    ///
    /// This is true when there is no previous draft. Role order and PostgreSQL
    /// aliases alone do not count as a change. An omitted tuning object differs
    /// from an empty one, and an explicit tuning value differs from an omitted
    /// one. Reordered tuning keys do not.
    #[must_use]
    pub fn changed(&self) -> bool {
        self.changed
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RawRequest {
    config: RawConfig,
    #[serde(default)]
    previous: Option<Value>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RawConfig {
    table: String,
    key: String,
    search: Vec<String>,
    types: Value,
    #[serde(rename = "return")]
    return_fields: Vec<String>,
    roles: Vec<String>,
    #[serde(default)]
    weights: BTreeMap<String, Value>,
    #[serde(default, rename = "where")]
    conditions: BTreeMap<String, bool>,
    #[serde(default)]
    geo: Option<String>,
    #[serde(default)]
    vector: Option<String>,
    #[serde(default)]
    proximity: bool,
    #[serde(default)]
    fragments: bool,
    #[serde(default)]
    filters: bool,
    #[serde(default)]
    tuning: Slot<RawTuning>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
struct RoleSet {
    anon: bool,
    authenticated: bool,
}

#[derive(Eq, PartialEq)]
struct Options {
    conditions: Vec<(ColumnName, bool)>,
    geo: Option<ColumnName>,
    vector: Option<ColumnName>,
    proximity: bool,
    fragments: bool,
    filters: bool,
    tuning: Option<tuning::Tuning>,
}

#[derive(Eq, PartialEq)]
struct Validated {
    table: TableName,
    key: ColumnName,
    search: Vec<ColumnName>,
    types: Vec<PgType>,
    return_fields: Vec<ColumnName>,
    roles: RoleSet,
    weights: Vec<u8>,
    options: Options,
}

#[derive(Serialize)]
struct IndexBody<'a> {
    column: &'a str,
    #[serde(rename = "type")]
    data_type: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    weight: Option<u8>,
}

#[derive(Serialize)]
struct SuccessBody<'a> {
    ok: bool,
    #[serde(serialize_with = "serialize_indexes")]
    indexes: &'a [Index],
    fields: Names<'a>,
    highlights: Names<'a>,
    added: Names<'a>,
    removed: Names<'a>,
    indexed: Names<'a>,
    unindexed: Names<'a>,
    #[serde(rename = "returnAdded")]
    return_added: Names<'a>,
    #[serde(rename = "returnRemoved")]
    return_removed: Names<'a>,
    changed: bool,
}

struct Names<'a>(&'a [ColumnName]);

impl Serialize for Names<'_> {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.collect_seq(self.0.iter().map(ColumnName::as_str))
    }
}

fn serialize_indexes<S: serde::Serializer>(
    indexes: &[Index],
    serializer: S,
) -> Result<S::Ok, S::Error> {
    serializer.collect_seq(indexes.iter().map(|index| IndexBody {
        column: index.column().as_str(),
        data_type: index.data_type().as_str(),
        weight: (index.weight() != 1).then_some(index.weight()),
    }))
}

/// Validates planner input and returns the projection and diff.
///
/// `input` is one UTF-8 JSON document of at most [`MAX_INPUT_BYTES`] bytes.
/// The document is `{ "config": Config, "previous": Config | null }`.
/// `previous` may be omitted. `Config` carries `table`, `key`, `search`,
/// `types`, `return`, and `roles`. Optional `weights` map search columns to
/// integers from 1 to 100. `geo`, `vector`, `proximity`, `fragments` and `filters`
/// are part of the diff. The optional `where` map holds fixed boolean conditions.
/// Optional `tuning` selects configurable matching. Omitting it differs from `{}`.
/// A missing tuning key differs from an explicit default. JSON null is rejected.
///
/// # Errors
///
/// Returns [`PlanError`] when the document is too large, not UTF-8, too deeply
/// nested, not the expected JSON shape, or fails a name, type, role, count,
/// tuning, or previous-table check.
///
/// # Panics
///
/// Does not panic on malformed input.
///
/// # Examples
///
/// ```
/// # fn demo() -> Result<(), kizunasearch_core::PlanError> {
/// let input = br#"{"config":{"table":"products","key":"id","search":["name"],"types":{"name":"text"},"return":["name"],"roles":["authenticated"]}}"#;
/// let plan = kizunasearch_core::plan(input)?;
/// assert_eq!(
///     plan.fields().first().map(kizunasearch_core::ColumnName::as_str),
///     Some("name")
/// );
/// assert!(plan.changed());
/// # Ok(())
/// # }
/// ```
#[must_use]
pub fn plan(input: &[u8]) -> Result<Plan, PlanError> {
    if input.len() > MAX_INPUT_BYTES {
        return Err(PlanError::input_too_large());
    }
    let text =
        std::str::from_utf8(input).map_err(|_| PlanError::current(ErrorKind::InvalidUtf8))?;
    scan_nesting(text).map_err(PlanError::current)?;
    let request = match serde_json::from_str::<RawRequest>(text) {
        Ok(request) => request,
        Err(error) => return Err(PlanError::current(classify_de(&error))),
    };
    let current = validate_config(&request.config).map_err(PlanError::current)?;
    let previous = decode_previous(request.previous)?;
    if let Some(prev) = &previous {
        if prev.table != current.table {
            return Err(PlanError::current(ErrorKind::PreviousTable));
        }
    }
    Ok(into_plan(current, previous))
}

/// Returns the compact JSON response for `input`.
///
/// Success is `{"ok":true,...}`. Failure is `{"ok":false,"error":"..."}`.
/// The string has no trailing newline.
///
/// # Allocation
///
/// Serializes borrowed lists directly into the response string.
/// When the serialized plan would exceed
/// [`MAX_RESPONSE_BYTES`], the response is an error object instead.
#[must_use]
pub fn response_json(input: &[u8]) -> String {
    let json = match plan(input) {
        Ok(value) => serialize_plan(&value),
        Err(error) => error.to_json(),
    };
    bounded_json(json)
}

fn bounded_json(json: String) -> String {
    if json.len() <= MAX_RESPONSE_BYTES {
        json
    } else {
        let fallback = PlanError::response_too_large().to_json();
        if fallback.len() <= MAX_RESPONSE_BYTES {
            fallback
        } else {
            FALLBACK_JSON.to_owned()
        }
    }
}

fn serialize_plan(plan: &Plan) -> String {
    let body = SuccessBody {
        ok: true,
        indexes: plan.indexes(),
        fields: Names(plan.fields()),
        highlights: Names(plan.highlights()),
        added: Names(plan.added()),
        removed: Names(plan.removed()),
        indexed: Names(plan.indexed()),
        unindexed: Names(plan.unindexed()),
        return_added: Names(plan.return_added()),
        return_removed: Names(plan.return_removed()),
        changed: plan.changed(),
    };
    serde_json::to_string(&body).unwrap_or_else(|_| FALLBACK_JSON.to_owned())
}

fn classify_de(error: &serde_json::Error) -> ErrorKind {
    if error.is_data() {
        ErrorKind::InvalidConfig
    } else {
        ErrorKind::InvalidJson
    }
}

// The scanner is only a ceiling. It counts objects and arrays outside strings
// so a 64 KiB document cannot force serde's recursion. Serde still rejects
// malformed JSON.
fn scan_nesting(input: &str) -> Result<(), ErrorKind> {
    let mut depth = 0usize;
    let mut in_string = false;
    let mut escape = false;
    for byte in input.bytes() {
        if in_string {
            if escape {
                escape = false;
                continue;
            }
            match byte {
                b'\\' => escape = true,
                b'"' => in_string = false,
                _ => {}
            }
            continue;
        }
        match byte {
            b'"' => in_string = true,
            b'{' | b'[' => {
                depth = depth.checked_add(1).ok_or(ErrorKind::NestingTooDeep)?;
                if depth > MAX_NESTING_DEPTH {
                    return Err(ErrorKind::NestingTooDeep);
                }
            }
            b'}' | b']' => {
                depth = depth.checked_sub(1).ok_or(ErrorKind::InvalidJson)?;
            }
            _ => {}
        }
    }
    Ok(())
}

fn decode_previous(value: Option<Value>) -> Result<Option<Validated>, PlanError> {
    let Some(value) = value.filter(|item| !item.is_null()) else {
        return Ok(None);
    };
    let raw = serde_json::from_value::<RawConfig>(value)
        .map_err(|_| PlanError::previous(ErrorKind::InvalidConfig))?;
    validate_config(&raw).map(Some).map_err(PlanError::previous)
}

fn validate_config(raw: &RawConfig) -> Result<Validated, ErrorKind> {
    let table = TableName::parse(&raw.table)?;
    let key = ColumnName::parse(&raw.key)?;
    // Missing search types are errors. The JavaScript planner defaults an
    // absent type to `text`; this API receives an explicit map and rejects holes.
    if !raw.types.is_object() {
        return Err(ErrorKind::TypesNotObject);
    }
    let search = parse_search(&raw.search)?;
    let return_fields = parse_return(&raw.return_fields)?;
    if distinct_count(&search, &return_fields) > MAX_COLUMNS {
        return Err(ErrorKind::TooManyColumns);
    }
    let types = parse_types(&raw.types, &search)?;
    let roles = parse_roles(&raw.roles)?;
    let weights = parse_weights(&raw.weights, &search)?;
    if (raw.fragments || raw.proximity) && !types.iter().copied().any(PgType::is_scalar_text) {
        return Err(ErrorKind::MissingTextField);
    }
    let geo = raw.geo.as_deref().map(ColumnName::parse).transpose()?;
    let vector = raw.vector.as_deref().map(ColumnName::parse).transpose()?;
    if raw.conditions.len() > MAX_COLUMNS {
        return Err(ErrorKind::InvalidCondition);
    }
    let mut conditions = Vec::with_capacity(raw.conditions.len());
    for (field, value) in &raw.conditions {
        let name = ColumnName::parse(field)?;
        if name == key
            || Some(name) == geo
            || Some(name) == vector
            || search
                .iter()
                .zip(&types)
                .any(|(column, ty)| *column == name && *ty != PgType::Bool)
        {
            return Err(ErrorKind::InvalidCondition);
        }
        conditions.push((name, *value));
    }
    let tuning = match &raw.tuning {
        Slot::Omitted => None,
        Slot::Set(raw_tuning) => Some(tuning::validate(raw_tuning, &search, &types)?),
    };
    let options = Options {
        conditions,
        geo,
        vector,
        fragments: raw.fragments,
        proximity: raw.proximity,
        filters: raw.filters,
        tuning,
    };
    debug_assert_eq!(search.len(), types.len());
    Ok(Validated {
        table,
        key,
        search,
        types,
        return_fields,
        roles,
        weights,
        options,
    })
}

fn parse_weights(
    input: &BTreeMap<String, Value>,
    search: &[ColumnName],
) -> Result<Vec<u8>, ErrorKind> {
    let mut weights = vec![1; search.len()];
    for (field, value) in input {
        let Some((_, weight)) = search
            .iter()
            .zip(&mut weights)
            .find(|(name, _)| name.as_str() == field)
        else {
            return Err(ErrorKind::InvalidWeight);
        };
        *weight = value
            .as_u64()
            .and_then(|n| u8::try_from(n).ok())
            .filter(|n| (1..=100).contains(n))
            .ok_or(ErrorKind::InvalidWeight)?;
    }
    Ok(weights)
}

fn parse_search(values: &[String]) -> Result<Vec<ColumnName>, ErrorKind> {
    if values.is_empty() {
        return Err(ErrorKind::SearchRequired);
    }
    parse_columns(values, ErrorKind::DuplicateSearch)
}

fn parse_return(values: &[String]) -> Result<Vec<ColumnName>, ErrorKind> {
    parse_columns(values, ErrorKind::DuplicateReturn)
}

fn parse_columns(values: &[String], duplicate: ErrorKind) -> Result<Vec<ColumnName>, ErrorKind> {
    if values.len() > MAX_COLUMNS {
        return Err(ErrorKind::TooManyColumns);
    }
    let mut names = Vec::with_capacity(values.len());
    for value in values {
        let name = ColumnName::parse(value)?;
        if names.contains(&name) {
            return Err(duplicate);
        }
        names.push(name);
    }
    Ok(names)
}

fn distinct_count(search: &[ColumnName], return_fields: &[ColumnName]) -> usize {
    let mut count = search.len();
    for name in return_fields {
        if !search.contains(name) {
            count = count.saturating_add(1);
        }
    }
    count
}

fn parse_types(types: &Value, search: &[ColumnName]) -> Result<Vec<PgType>, ErrorKind> {
    let Some(map) = types.as_object() else {
        return Err(ErrorKind::TypesNotObject);
    };
    if map.len() > MAX_COLUMNS {
        return Err(ErrorKind::UnknownTypeField);
    }
    for key in map.keys() {
        let Ok(name) = ColumnName::parse(key) else {
            return Err(ErrorKind::UnknownTypeField);
        };
        if !search.contains(&name) {
            return Err(ErrorKind::UnknownTypeField);
        }
    }
    let mut parsed = Vec::with_capacity(search.len());
    for name in search {
        let Some(value) = map.get(name.as_str()) else {
            return Err(ErrorKind::MissingType { field: *name });
        };
        let Some(raw) = value.as_str() else {
            return Err(ErrorKind::UnsupportedType { field: *name });
        };
        let Some(data_type) = canonical_type(raw) else {
            return Err(ErrorKind::UnsupportedType { field: *name });
        };
        parsed.push(data_type);
    }
    Ok(parsed)
}

fn parse_roles(roles: &[String]) -> Result<RoleSet, ErrorKind> {
    if roles.is_empty() || roles.len() > 2 {
        return Err(ErrorKind::BadRoles);
    }
    let mut set = RoleSet {
        anon: false,
        authenticated: false,
    };
    for role in roles {
        match role.as_str() {
            "anon" => {
                if set.anon {
                    return Err(ErrorKind::BadRoles);
                }
                set.anon = true;
            }
            "authenticated" => {
                if set.authenticated {
                    return Err(ErrorKind::BadRoles);
                }
                set.authenticated = true;
            }
            _ => return Err(ErrorKind::BadRoles),
        }
    }
    debug_assert!(set.anon || set.authenticated);
    Ok(set)
}

fn into_plan(current: Validated, previous: Option<Validated>) -> Plan {
    debug_assert_eq!(current.search.len(), current.types.len());
    let mut indexes = Vec::with_capacity(current.search.len());
    for ((column, data_type), weight) in current
        .search
        .iter()
        .copied()
        .zip(current.types.iter().copied())
        .zip(current.weights.iter().copied())
    {
        indexes.push(Index {
            column,
            data_type,
            weight,
        });
    }
    debug_assert_eq!(indexes.len(), current.search.len());
    let highlights = highlights_of(&current);
    let changed = previous.as_ref() != Some(&current);
    let (added, removed) = match &previous {
        None => (diff_columns(&current), Vec::new()),
        Some(prev)
            if prev.search == current.search && prev.return_fields == current.return_fields =>
        {
            (Vec::new(), Vec::new())
        }
        Some(prev) => {
            let current_columns = diff_columns(&current);
            let previous_columns = diff_columns(prev);
            let added = difference(&current_columns, &previous_columns);
            let removed = difference(&previous_columns, &current_columns);
            (added, removed)
        }
    };
    let (old_search, old_return) = match &previous {
        Some(prev) => (prev.search.as_slice(), prev.return_fields.as_slice()),
        None => (&[][..], &[][..]),
    };
    Plan {
        indexes,
        indexed: difference(&current.search, old_search),
        unindexed: difference(old_search, &current.search),
        return_added: difference(&current.return_fields, old_return),
        return_removed: difference(old_return, &current.return_fields),
        fields: current.return_fields,
        highlights,
        added,
        removed,
        changed,
    }
}

fn highlights_of(config: &Validated) -> Vec<ColumnName> {
    let mut highlights = Vec::with_capacity(config.search.len());
    for (name, data_type) in config
        .search
        .iter()
        .copied()
        .zip(config.types.iter().copied())
    {
        if data_type.is_scalar_text() && config.return_fields.contains(&name) {
            highlights.push(name);
        }
    }
    highlights
}

fn diff_columns(config: &Validated) -> Vec<ColumnName> {
    let mut columns = Vec::with_capacity(MAX_COLUMNS);
    columns.extend(config.search.iter().copied());
    for name in &config.return_fields {
        if !columns.contains(name) {
            columns.push(*name);
        }
    }
    debug_assert!(columns.len() <= MAX_COLUMNS);
    columns
}

fn difference(source: &[ColumnName], other: &[ColumnName]) -> Vec<ColumnName> {
    if source == other {
        return Vec::new();
    }
    let mut names = Vec::with_capacity(source.len());
    for name in source {
        if !other.contains(name) {
            names.push(*name);
        }
    }
    names
}
