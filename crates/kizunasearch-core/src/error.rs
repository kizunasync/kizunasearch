//! Copyable planner failures and their JSON form.

use std::fmt;

use serde::Serialize;

use crate::MAX_COLUMNS;
use crate::name::ColumnName;

/// Why a planner document was rejected.
///
/// Column-specific variants carry a validated name. They do not carry the
/// rejected type text or any other caller-supplied string.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ErrorKind {
    /// The document is longer than [`MAX_INPUT_BYTES`](crate::MAX_INPUT_BYTES).
    InputTooLarge,
    /// The document is not UTF-8.
    InvalidUtf8,
    /// Objects or arrays are nested deeper than [`MAX_NESTING_DEPTH`](crate::MAX_NESTING_DEPTH).
    NestingTooDeep,
    /// The bytes are not a JSON document.
    InvalidJson,
    /// The JSON shape is not a planner request.
    InvalidConfig,
    /// A table, key, or column name failed the identifier rule.
    Identifier {
        /// Maximum length that applied to the rejected name.
        limit: u8,
    },
    /// `types` was present but was not a JSON object.
    TypesNotObject,
    /// `search` was empty.
    SearchRequired,
    /// A name list or the distinct projection exceeded [`MAX_COLUMNS`](crate::MAX_COLUMNS).
    TooManyColumns,
    /// `search` listed one column twice.
    DuplicateSearch,
    /// `return` listed one column twice.
    DuplicateReturn,
    /// `types` named a column that is not being searched.
    UnknownTypeField,
    /// A ranking weight is out of bounds or names a field outside the search.
    InvalidWeight,
    /// A fixed condition conflicts with a known column or exceeds the field limit.
    InvalidCondition,
    /// An option needs a scalar text field.
    MissingTextField,
    /// A tuning number is outside the range for that setting.
    TuningOutOfRange,
    /// The one-typo length is above the two-typo length once omitted defaults apply.
    TuningLengthOrder,
    /// A tuning field override does not name a searched text, varchar, or text[] column.
    InvalidTuningField,
    /// Tuning is present but no searched column is text, varchar, or text[].
    MissingWordField,
    /// A search column had no entry in `types`.
    MissingType {
        /// Search column that lacks a type.
        field: ColumnName,
    },
    /// A search column has no supported index strategy.
    UnsupportedType {
        /// Search column whose type was rejected.
        field: ColumnName,
    },
    /// `roles` was empty, duplicated, or not `anon` / `authenticated`.
    BadRoles,
    /// `previous` described a different table from `config`.
    PreviousTable,
    /// The serialized plan did not fit in [`MAX_RESPONSE_BYTES`](crate::MAX_RESPONSE_BYTES).
    ResponseTooLarge,
}

/// A planner rejection.
///
/// When [`Self::is_previous`] is set, the display text names the previous
/// configuration. The previous-table mismatch stays on the current document
/// because its message already says that.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct PlanError {
    kind: ErrorKind,
    previous: bool,
}

#[derive(Serialize)]
struct ErrorBody<'a> {
    ok: bool,
    error: &'a str,
}

pub(crate) const FALLBACK_JSON: &str = r#"{"ok":false,"error":"Could not encode the response."}"#;

impl PlanError {
    pub(crate) fn current(kind: ErrorKind) -> Self {
        Self {
            kind,
            previous: false,
        }
    }

    pub(crate) fn previous(kind: ErrorKind) -> Self {
        Self {
            kind,
            previous: true,
        }
    }

    /// Error for a document larger than the input ceiling.
    #[must_use]
    pub fn input_too_large() -> Self {
        Self::current(ErrorKind::InputTooLarge)
    }

    pub(crate) fn response_too_large() -> Self {
        Self::current(ErrorKind::ResponseTooLarge)
    }

    /// The failure category.
    #[must_use]
    pub fn kind(self) -> ErrorKind {
        self.kind
    }

    /// Whether the failure is inside `previous` rather than `config`.
    #[must_use]
    pub fn is_previous(self) -> bool {
        self.previous
    }

    /// Serializes this error as `{"ok":false,"error":"..."}`.
    ///
    /// # Allocation
    ///
    /// Allocates one compact JSON string. The message is a fixed sentence
    /// plus, for column-specific errors, one validated identifier.
    #[must_use]
    pub fn to_json(self) -> String {
        let message = self.to_string();
        let body = ErrorBody {
            ok: false,
            error: &message,
        };
        serde_json::to_string(&body).unwrap_or_else(|_| FALLBACK_JSON.to_owned())
    }
}

impl fmt::Display for PlanError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        if self.previous {
            formatter.write_str("Previous: ")?;
        }
        match self.kind {
            ErrorKind::InputTooLarge => formatter.write_str("Input exceeds 64 KiB."),
            ErrorKind::InvalidUtf8 => formatter.write_str("Input is not UTF-8."),
            ErrorKind::NestingTooDeep => formatter.write_str("Input nesting is too deep."),
            ErrorKind::InvalidJson => formatter.write_str("Invalid JSON."),
            ErrorKind::InvalidConfig => formatter.write_str("Invalid configuration."),
            ErrorKind::Identifier { limit } => write!(
                formatter,
                "Use lowercase names starting with a letter and containing only letters, numbers and underscores (up to {limit} characters)."
            ),
            ErrorKind::TypesNotObject => {
                formatter.write_str("Use a map of field names to PostgreSQL types.")
            }
            ErrorKind::SearchRequired => {
                formatter.write_str("Select at least one supported search column.")
            }
            ErrorKind::TooManyColumns => {
                write!(formatter, "Select up to {MAX_COLUMNS} columns.")
            }
            ErrorKind::DuplicateSearch => formatter.write_str("Choose each search column once."),
            ErrorKind::DuplicateReturn => formatter.write_str("Choose each return column once."),
            ErrorKind::InvalidWeight => {
                formatter.write_str("Use whole weights from 1 to 100 for searched columns only.")
            }
            ErrorKind::InvalidCondition => {
                formatter.write_str("Use up to 16 boolean fields for fixed row conditions.")
            }
            ErrorKind::MissingTextField => formatter
                .write_str("Partial words and proximity require a text or varchar search column."),
            ErrorKind::TuningOutOfRange => formatter.write_str(
                "Use typo lengths from 1 to 80, typo counts from 0 to 2, thresholds from 0 to 100 and candidate limits from 0 to 100.",
            ),
            ErrorKind::TuningLengthOrder => formatter.write_str(
                "Keep the one-typo length at or below the two-typo length. Omitted lengths use 4 and 7.",
            ),
            ErrorKind::InvalidTuningField => formatter.write_str(
                "Override prefix and typo limits only on searched text, varchar, or text[] columns.",
            ),
            ErrorKind::MissingWordField => formatter
                .write_str("Tuning requires a searched text, varchar, or text[] column."),
            ErrorKind::UnknownTypeField => formatter.write_str("Unknown field in the types map."),
            ErrorKind::MissingType { field } => {
                write!(formatter, "Missing PostgreSQL type for {}.", field.as_str())
            }
            ErrorKind::UnsupportedType { field } => {
                write!(
                    formatter,
                    "Unsupported search type for {}. Check the type reference.",
                    field.as_str()
                )
            }
            ErrorKind::BadRoles => formatter.write_str("Choose authenticated, anon or both roles."),
            ErrorKind::PreviousTable => {
                formatter.write_str("Previous configuration must describe the same table.")
            }
            ErrorKind::ResponseTooLarge => {
                formatter.write_str("Response exceeded the output bound.")
            }
        }
    }
}

impl std::error::Error for PlanError {}

#[cfg(test)]
mod tests {
    use super::{ErrorKind, PlanError};

    #[test]
    fn serializes_current_and_previous_errors_in_field_order() {
        let current = PlanError::current(ErrorKind::BadRoles);
        assert_eq!(
            current.to_json(),
            r#"{"ok":false,"error":"Choose authenticated, anon or both roles."}"#
        );
        let previous = PlanError::previous(ErrorKind::BadRoles);
        assert!(previous.is_previous());
        assert_eq!(
            previous.to_json(),
            r#"{"ok":false,"error":"Previous: Choose authenticated, anon or both roles."}"#
        );
    }

    #[test]
    fn response_too_large_message_fits_the_output_bound() {
        let json = PlanError::response_too_large().to_json();
        assert!(json.len() <= crate::MAX_RESPONSE_BYTES);
        assert_eq!(
            json,
            r#"{"ok":false,"error":"Response exceeded the output bound."}"#
        );
    }
}
