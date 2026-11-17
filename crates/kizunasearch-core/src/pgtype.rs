//! Canonical search types shared with the JavaScript planner.
//!
//! The planner preserves PostgreSQL's native numeric precision with a B-tree.
//! PGroonga handles the other types, including `float4` widened to `float8`.

/// A PostgreSQL type with a supported search strategy.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum PgType {
    /// `text`
    Text,
    /// `varchar`
    Varchar,
    /// `text[]`
    TextArray,
    /// `varchar[]`
    VarcharArray,
    /// `jsonb`
    Jsonb,
    /// `int4[]`
    Int4Array,
    /// `uuid`
    Uuid,
    /// `bool`
    Bool,
    /// `int2`
    Int2,
    /// `int4`
    Int4,
    /// `int8`
    Int8,
    /// `float4`
    Float4,
    /// `float8`
    Float8,
    /// Exact decimals stored as `numeric` or `decimal`.
    Numeric,
    /// `timestamp`
    Timestamp,
    /// `timestamptz`
    Timestamptz,
}

impl PgType {
    /// Canonical type name used in planner output.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Text => "text",
            Self::Varchar => "varchar",
            Self::TextArray => "text[]",
            Self::VarcharArray => "varchar[]",
            Self::Jsonb => "jsonb",
            Self::Int4Array => "int4[]",
            Self::Uuid => "uuid",
            Self::Bool => "bool",
            Self::Int2 => "int2",
            Self::Int4 => "int4",
            Self::Int8 => "int8",
            Self::Float4 => "float4",
            Self::Float8 => "float8",
            Self::Numeric => "numeric",
            Self::Timestamp => "timestamp",
            Self::Timestamptz => "timestamptz",
        }
    }

    /// Whether highlight positions apply.
    ///
    /// Only scalar `text` and `varchar` qualify. Array, JSON, numeric, boolean,
    /// UUID, and timestamp values do not.
    #[must_use]
    pub const fn is_scalar_text(self) -> bool {
        matches!(self, Self::Text | Self::Varchar)
    }

    fn from_normalized(name: &str) -> Option<Self> {
        match name {
            "text" => Some(Self::Text),
            "varchar" | "character varying" => Some(Self::Varchar),
            "text[]" | "_text" => Some(Self::TextArray),
            "varchar[]" | "character varying[]" | "_varchar" => Some(Self::VarcharArray),
            "jsonb" => Some(Self::Jsonb),
            "int4[]" | "integer[]" | "_int4" => Some(Self::Int4Array),
            "uuid" => Some(Self::Uuid),
            "bool" | "boolean" => Some(Self::Bool),
            "int2" | "smallint" => Some(Self::Int2),
            "int4" | "integer" | "int" => Some(Self::Int4),
            "int8" | "bigint" => Some(Self::Int8),
            "float4" | "real" => Some(Self::Float4),
            "float8" | "double precision" => Some(Self::Float8),
            "numeric" | "decimal" => Some(Self::Numeric),
            "timestamp" | "timestamp without time zone" => Some(Self::Timestamp),
            "timestamptz" | "timestamp with time zone" => Some(Self::Timestamptz),
            _ => None,
        }
    }
}

/// Normalizes a PostgreSQL type name the way `packages/cli/planner.mjs` does.
pub(crate) fn canonical_type(raw: &str) -> Option<PgType> {
    let raw = raw.trim();
    if let Some((name, args)) = raw.split_once('(') {
        let name = name.trim_end();
        if name.eq_ignore_ascii_case("numeric") || name.eq_ignore_ascii_case("decimal") {
            return decimal_type(args.strip_suffix(')')?);
        }
    }
    let mut buffer = [0u8; 64];
    let normalized = normalize_type(raw, &mut buffer)?;
    let kind = PgType::from_normalized(normalized)?;
    (kind != PgType::Numeric || !raw.contains('(')).then_some(kind)
}

fn decimal_type(args: &str) -> Option<PgType> {
    let (precision, scale) = args.split_once(',').unwrap_or((args, "0"));
    let precision = precision.trim();
    let scale = scale.trim();
    if precision.starts_with('+') || !(1..=1000).contains(&precision.parse::<u16>().ok()?) {
        return None;
    }
    (-1000..=1000)
        .contains(&scale.parse::<i16>().ok()?)
        .then_some(PgType::Numeric)
}

fn normalize_type<'a>(raw: &str, buffer: &'a mut [u8; 64]) -> Option<&'a str> {
    let trimmed = raw.trim().as_bytes();
    let mut written = 0usize;
    let mut index = 0usize;
    while index < trimmed.len() {
        let byte = *trimmed.get(index)?;
        if byte == b'(' {
            let mut end = index.saturating_add(1);
            let digits_at = end;
            while end < trimmed.len() && trimmed.get(end).is_some_and(u8::is_ascii_digit) {
                end = end.saturating_add(1);
            }
            if end > digits_at && trimmed.get(end) == Some(&b')') {
                index = end.saturating_add(1);
                continue;
            }
        }
        if !byte.is_ascii() || written >= buffer.len() {
            return None;
        }
        let Some(slot) = buffer.get_mut(written) else {
            return None;
        };
        *slot = byte.to_ascii_lowercase();
        written = written.saturating_add(1);
        index = index.saturating_add(1);
    }
    let bytes = buffer.get(..written)?;
    std::str::from_utf8(bytes).ok()
}

#[cfg(test)]
mod tests {
    use super::{PgType, canonical_type};

    #[test]
    fn aliases_match_the_javascript_planner() {
        let cases = [
            ("text", "text"),
            ("TEXT", "text"),
            (" varchar(10) ", "varchar"),
            ("character varying", "varchar"),
            ("character varying(120)[]", "varchar[]"),
            ("text[]", "text[]"),
            ("_text", "text[]"),
            ("varchar[]", "varchar[]"),
            ("_varchar", "varchar[]"),
            ("jsonb", "jsonb"),
            ("int4[]", "int4[]"),
            ("integer[]", "int4[]"),
            ("INTEGER[]", "int4[]"),
            ("_int4", "int4[]"),
            ("uuid", "uuid"),
            ("bool", "bool"),
            ("boolean", "bool"),
            ("int2", "int2"),
            ("smallint", "int2"),
            ("int4", "int4"),
            ("integer", "int4"),
            ("  Int  ", "int4"),
            ("int", "int4"),
            ("int8", "int8"),
            ("bigint", "int8"),
            ("float4", "float4"),
            ("real", "float4"),
            ("float8", "float8"),
            ("double precision", "float8"),
            ("numeric", "numeric"),
            ("DECIMAL", "numeric"),
            ("numeric(22,2)", "numeric"),
            ("decimal(10)", "numeric"),
            ("Numeric (8, -2)", "numeric"),
            ("timestamp", "timestamp"),
            ("timestamp(6) without time zone", "timestamp"),
            ("timestamptz", "timestamptz"),
            ("timestamp(3) with time zone", "timestamptz"),
        ];
        for (raw, expected) in cases {
            let parsed = canonical_type(raw).unwrap_or_else(|| panic!("alias {raw}"));
            assert_eq!(parsed.as_str(), expected, "{raw}");
        }
    }

    #[test]
    fn rejects_types_the_planner_does_not_index() {
        for raw in [
            "",
            "numeric[]",
            "numeric(0)",
            "decimal(10,1001)",
            "decimal(12,2,3)",
            "numeric(10,)",
            "num(4)eric",
            "numeric(12,2);",
            "date",
            "float",
            "json",
            "time",
            "varchar(",
            "text[][]",
            "int4range",
            "double  precision",
        ] {
            assert_eq!(canonical_type(raw), None, "{raw}");
        }
    }

    #[test]
    fn canonical_names_round_trip() {
        let kinds = [
            PgType::Text,
            PgType::Varchar,
            PgType::TextArray,
            PgType::VarcharArray,
            PgType::Jsonb,
            PgType::Int4Array,
            PgType::Uuid,
            PgType::Bool,
            PgType::Int2,
            PgType::Int4,
            PgType::Int8,
            PgType::Float4,
            PgType::Float8,
            PgType::Numeric,
            PgType::Timestamp,
            PgType::Timestamptz,
        ];
        assert_eq!(kinds.len(), 16);
        for kind in kinds {
            assert_eq!(canonical_type(kind.as_str()), Some(kind));
        }
    }

    #[test]
    fn only_text_and_varchar_are_scalar_text() {
        assert!(PgType::Text.is_scalar_text());
        assert!(PgType::Varchar.is_scalar_text());
        assert!(!PgType::TextArray.is_scalar_text());
        assert!(!PgType::VarcharArray.is_scalar_text());
        assert!(!PgType::Jsonb.is_scalar_text());
        assert!(!PgType::Int4Array.is_scalar_text());
        assert!(!PgType::Uuid.is_scalar_text());
        assert!(!PgType::Bool.is_scalar_text());
        assert!(!PgType::Int2.is_scalar_text());
        assert!(!PgType::Int4.is_scalar_text());
        assert!(!PgType::Int8.is_scalar_text());
        assert!(!PgType::Float4.is_scalar_text());
        assert!(!PgType::Float8.is_scalar_text());
        assert!(!PgType::Numeric.is_scalar_text());
        assert!(!PgType::Timestamp.is_scalar_text());
        assert!(!PgType::Timestamptz.is_scalar_text());
    }
}
