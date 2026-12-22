#![forbid(unsafe_code)]
//! Validation, column projection, and diff for a KizunaSearch planner draft.
//!
//! SQL generation and live schema checks stay in the JavaScript planner. This
//! crate checks an already normalized configuration and, when a previous
//! configuration is present, the difference from that draft.
//!
//! # Allocation
//!
//! Allocation-conscious. Input larger than [`MAX_INPUT_BYTES`] is rejected
//! before parsing. Nesting deeper than [`MAX_NESTING_DEPTH`] is rejected
//! before `serde_json` builds a document. Each name list holds at most
//! [`MAX_COLUMNS`] validated names. Tuning overrides are packed into a fixed
//! list of that same size. Errors are [`Copy`] and do not own strings.
//! Parsing then allocates in proportion to the accepted input, which cannot
//! exceed 64 KiB.
//!
//! # Determinism
//!
//! Indexes follow search order. `fields` follows `return` order. Highlights are
//! the `text` and `varchar` search columns that also appear in `return`, in
//! search order. Added columns follow the current projection order. Removed
//! columns follow the previous projection order. Projection order is the
//! search list, then return columns that are not searched.
//! Search and return changes also have independent lists. Additions follow
//! each current list and removals follow its previous order.
//!
//! `changed` is false when a previous draft has the same key, ordered search
//! columns, canonical types, field weights, ordered result fields, roles and
//! search options. Options include location and vector columns, proximity,
//! fragments, filters, fixed row conditions and tuning. Reordering roles,
//! conditions or tuning keys, using equivalent PostgreSQL type names or making
//! a default weight explicit leaves the plan unchanged. Omitting tuning differs
//! from an empty tuning object, and an explicit tuning value differs from an
//! omitted one. A different table is an error.
//!
//! # Panics
//!
//! [`plan`] and [`response_json`] do not panic on malformed input.
//!
//! Declared MSRV is 1.85 (edition 2024). Direct dependencies are serde 1.0.230
//! and serde_json 1.0.157. The `kizunasearch-core` binary reads one stdin
//! document, applies the same byte ceiling, and writes the JSON from
//! [`response_json`] plus a newline.

mod error;
mod name;
mod pgtype;
mod plan;
mod tuning;

pub use error::{ErrorKind, PlanError};
pub use name::ColumnName;
pub use pgtype::PgType;
pub use plan::{Index, Plan, plan, response_json};

/// Maximum accepted UTF-8 JSON document size, inclusive.
pub const MAX_INPUT_BYTES: usize = 64 * 1024;

/// Maximum serialized response size, inclusive.
///
/// A larger encoding becomes an error object instead of a truncated plan.
pub const MAX_RESPONSE_BYTES: usize = 16 * 1024;

/// Maximum search columns, return columns, and distinct projection columns.
pub const MAX_COLUMNS: usize = 16;

/// Maximum public table name length.
pub const MAX_TABLE_CHARS: u8 = 38;

/// Maximum key and column name length.
pub const MAX_COLUMN_CHARS: u8 = 48;

/// Maximum JSON object and array nesting accepted before parsing.
///
/// Braces and brackets inside strings do not count.
pub const MAX_NESTING_DEPTH: usize = 8;
