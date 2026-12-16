//! Optional search tuning.
//!
//! Allocation-conscious. Field overrides are packed into a fixed list of at
//! most 16 entries after validation. Omitted tuning differs from an empty
//! object. A missing key stays missing, so an explicit default can differ
//! from an omission. JSON null is rejected. Key order is ignored.

use std::collections::BTreeMap;
use std::fmt;
use std::marker::PhantomData;

use serde::Deserialize;
use serde::de::{self, Deserializer, MapAccess, Visitor};

use crate::MAX_COLUMNS;
use crate::error::ErrorKind;
use crate::name::ColumnName;
use crate::pgtype::PgType;

const DEFAULT_MIN_LEN_ONE_TYPO: u8 = 4;
const DEFAULT_MIN_LEN_TWO_TYPOS: u8 = 7;

/// A supplied JSON value, or a key that was left out.
///
/// Null is rejected here. Absence is handled by `#[serde(default)]` and never
/// calls this deserializer.
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub(crate) enum Slot<T> {
    #[default]
    Omitted,
    Set(T),
}

impl<'de, T> Deserialize<'de> for Slot<T>
where
    T: Deserialize<'de>,
{
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        match Option::<T>::deserialize(deserializer)? {
            Some(value) => Ok(Self::Set(value)),
            None => Err(de::Error::custom("null is not a valid setting")),
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
struct BoundedU8<const MIN: u8, const MAX: u8>(u8);

impl<const MIN: u8, const MAX: u8> BoundedU8<MIN, MAX> {
    fn new(value: u8) -> Result<Self, ErrorKind> {
        if (MIN..=MAX).contains(&value) {
            Ok(Self(value))
        } else {
            Err(ErrorKind::TuningOutOfRange)
        }
    }
}

macro_rules! string_enum {
    ($name:ident { $($variant:ident => $token:literal),+ $(,)? }) => {
        #[derive(Clone, Copy, Debug, Eq, PartialEq)]
        enum $name {
            $($variant,)+
        }

        impl<'de> Deserialize<'de> for $name {
            fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
            where
                D: Deserializer<'de>,
            {
                deserialize_token(deserializer, |value| match value {
                    $($token => Some(Self::$variant),)+
                    _ => None,
                })
            }
        }
    };
}

string_enum!(Matching {
    Fill => "fill",
    Best => "best",
    All => "all",
    Drop => "drop",
});

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum Prefix {
    True,
    False,
    Last,
}

impl<'de> Deserialize<'de> for Prefix {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        deserializer.deserialize_any(PrefixVisitor)
    }
}

struct PrefixVisitor;

impl Visitor<'_> for PrefixVisitor {
    type Value = Prefix;

    fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a boolean or the string last")
    }

    fn visit_bool<E>(self, value: bool) -> Result<Self::Value, E>
    where
        E: de::Error,
    {
        Ok(if value { Prefix::True } else { Prefix::False })
    }

    fn visit_str<E>(self, value: &str) -> Result<Self::Value, E>
    where
        E: de::Error,
    {
        if value == "last" {
            Ok(Prefix::Last)
        } else {
            Err(E::custom("invalid prefix"))
        }
    }

    fn visit_string<E>(self, value: String) -> Result<Self::Value, E>
    where
        E: de::Error,
    {
        self.visit_str(&value)
    }
}

string_enum!(DropTokensMode {
    RightToLeft => "right_to_left",
    LeftToRight => "left_to_right",
    BothSides => "both_sides",
});

string_enum!(SplitJoin {
    Off => "off",
    Fallback => "fallback",
    Always => "always",
});

string_enum!(Punctuation {
    Join => "join",
    Split => "split",
    Keep => "keep",
});

string_enum!(Accents {
    Fold => "fold",
    Preserve => "preserve",
});

string_enum!(HighlightMode {
    Literal => "literal",
    Token => "token",
    Off => "off",
});

string_enum!(TieBreak {
    Asc => "asc",
    Desc => "desc",
});

fn deserialize_token<'de, D, T>(
    deserializer: D,
    parse: fn(&str) -> Option<T>,
) -> Result<T, D::Error>
where
    D: Deserializer<'de>,
{
    struct TokenVisitor<T>(fn(&str) -> Option<T>);

    impl<'de, T> Visitor<'de> for TokenVisitor<T> {
        type Value = T;

        fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
            formatter.write_str("a string")
        }

        fn visit_str<E>(self, value: &str) -> Result<T, E>
        where
            E: de::Error,
        {
            self.0(value).ok_or_else(|| E::custom("unknown setting"))
        }

        fn visit_string<E>(self, value: String) -> Result<T, E>
        where
            E: de::Error,
        {
            self.visit_str(&value)
        }
    }

    deserializer.deserialize_any(TokenVisitor(parse))
}

fn deserialize_object<'de, T, D>(deserializer: D) -> Result<T, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    struct ObjectVisitor<T>(PhantomData<fn() -> T>);

    impl<'de, T> Visitor<'de> for ObjectVisitor<T>
    where
        T: Deserialize<'de>,
    {
        type Value = T;

        fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
            formatter.write_str("a JSON object")
        }

        fn visit_map<A>(self, map: A) -> Result<T, A::Error>
        where
            A: MapAccess<'de>,
        {
            T::deserialize(de::value::MapAccessDeserializer::new(map))
        }
    }

    deserializer.deserialize_map(ObjectVisitor(PhantomData))
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct OverrideBody {
    #[serde(default)]
    full_tolerance: Slot<bool>,
    #[serde(default)]
    prefix: Slot<Prefix>,
    #[serde(default)]
    max_typos: Slot<u8>,
}

#[derive(Debug)]
struct RawOverride(OverrideBody);

impl<'de> Deserialize<'de> for RawOverride {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        deserialize_object(deserializer).map(RawOverride)
    }
}

/// Settings object in canonical key order.
///
/// Declaration order matches the search-tuning plan. JSON key order is not
/// stored. Presence is. Arrays are not objects and are rejected.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct TuningBody {
    #[serde(default)]
    matching: Slot<Matching>,
    #[serde(default)]
    prefix: Slot<Prefix>,
    #[serde(default)]
    full_tolerance: Slot<bool>,
    #[serde(default, alias = "min_len_1typo")]
    min_len_one_typo: Slot<u8>,
    #[serde(default, alias = "min_len_2typo")]
    min_len_two_typos: Slot<u8>,
    #[serde(default)]
    max_typos: Slot<u8>,
    #[serde(default)]
    numeric_typos: Slot<bool>,
    #[serde(default)]
    typo_tokens_threshold: Slot<u8>,
    #[serde(default)]
    drop_tokens_threshold: Slot<u8>,
    #[serde(default)]
    drop_tokens_mode: Slot<DropTokensMode>,
    #[serde(default)]
    split_join: Slot<SplitJoin>,
    #[serde(default)]
    punctuation: Slot<Punctuation>,
    #[serde(default)]
    accents: Slot<Accents>,
    #[serde(default)]
    operators: Slot<bool>,
    #[serde(default)]
    highlights: Slot<HighlightMode>,
    #[serde(default)]
    tie_break: Slot<TieBreak>,
    #[serde(default)]
    max_candidates: Slot<u8>,
    #[serde(default)]
    fields: Slot<BTreeMap<String, RawOverride>>,
}

pub(crate) struct RawTuning(TuningBody);

impl<'de> Deserialize<'de> for RawTuning {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        deserialize_object(deserializer).map(RawTuning)
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
struct FieldEntry {
    full_tolerance: Slot<bool>,
    name: ColumnName,
    prefix: Slot<Prefix>,
    max_typos: Slot<BoundedU8<0, 2>>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
struct FieldList {
    entries: [Option<FieldEntry>; MAX_COLUMNS],
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) struct Tuning {
    matching: Slot<Matching>,
    prefix: Slot<Prefix>,
    full_tolerance: Slot<bool>,
    min_len_one_typo: Slot<BoundedU8<1, 80>>,
    min_len_two_typos: Slot<BoundedU8<1, 80>>,
    max_typos: Slot<BoundedU8<0, 2>>,
    numeric_typos: Slot<bool>,
    typo_tokens_threshold: Slot<BoundedU8<0, 100>>,
    drop_tokens_threshold: Slot<BoundedU8<0, 100>>,
    drop_tokens_mode: Slot<DropTokensMode>,
    split_join: Slot<SplitJoin>,
    punctuation: Slot<Punctuation>,
    accents: Slot<Accents>,
    operators: Slot<bool>,
    highlights: Slot<HighlightMode>,
    tie_break: Slot<TieBreak>,
    max_candidates: Slot<BoundedU8<0, 100>>,
    fields: Slot<FieldList>,
}

pub(crate) fn validate(
    raw: &RawTuning,
    search: &[ColumnName],
    types: &[PgType],
) -> Result<Tuning, ErrorKind> {
    let raw = &raw.0;
    debug_assert_eq!(search.len(), types.len());
    debug_assert!((1..=80).contains(&DEFAULT_MIN_LEN_ONE_TYPO));
    debug_assert!((1..=80).contains(&DEFAULT_MIN_LEN_TWO_TYPOS));
    debug_assert!(DEFAULT_MIN_LEN_ONE_TYPO <= DEFAULT_MIN_LEN_TWO_TYPOS);

    if let Slot::Set(fields) = &raw.fields {
        if fields.len() > MAX_COLUMNS {
            return Err(ErrorKind::TooManyColumns);
        }
    }

    let min_len_one_typo = optional_range::<1, 80>(raw.min_len_one_typo)?;
    let min_len_two_typos = optional_range::<1, 80>(raw.min_len_two_typos)?;
    // Omitted lengths take 4 and 7 for this check only. The stored slots stay
    // omitted so an explicit default can still count as a change.
    let one_typo = resolved_len(min_len_one_typo, DEFAULT_MIN_LEN_ONE_TYPO);
    let two_typos = resolved_len(min_len_two_typos, DEFAULT_MIN_LEN_TWO_TYPOS);
    if one_typo > two_typos {
        return Err(ErrorKind::TuningLengthOrder);
    }

    let max_typos = optional_range::<0, 2>(raw.max_typos)?;
    let typo_tokens_threshold = optional_range::<0, 100>(raw.typo_tokens_threshold)?;
    let drop_tokens_threshold = optional_range::<0, 100>(raw.drop_tokens_threshold)?;
    let max_candidates = optional_range::<0, 100>(raw.max_candidates)?;

    if !types.iter().copied().any(is_word_type) {
        return Err(ErrorKind::MissingWordField);
    }

    let fields = match &raw.fields {
        Slot::Omitted => Slot::Omitted,
        Slot::Set(map) => Slot::Set(pack_fields(map, search, types)?),
    };

    Ok(Tuning {
        matching: raw.matching,
        prefix: raw.prefix,
        full_tolerance: raw.full_tolerance,
        min_len_one_typo,
        min_len_two_typos,
        max_typos,
        numeric_typos: raw.numeric_typos,
        typo_tokens_threshold,
        drop_tokens_threshold,
        drop_tokens_mode: raw.drop_tokens_mode,
        split_join: raw.split_join,
        punctuation: raw.punctuation,
        accents: raw.accents,
        operators: raw.operators,
        highlights: raw.highlights,
        tie_break: raw.tie_break,
        max_candidates,
        fields,
    })
}

fn optional_range<const MIN: u8, const MAX: u8>(
    slot: Slot<u8>,
) -> Result<Slot<BoundedU8<MIN, MAX>>, ErrorKind> {
    match slot {
        Slot::Omitted => Ok(Slot::Omitted),
        Slot::Set(value) => BoundedU8::new(value).map(Slot::Set),
    }
}

fn resolved_len(slot: Slot<BoundedU8<1, 80>>, default: u8) -> u8 {
    match slot {
        Slot::Omitted => default,
        Slot::Set(value) => value.0,
    }
}

fn is_word_type(data_type: PgType) -> bool {
    matches!(
        data_type,
        PgType::Text | PgType::Varchar | PgType::TextArray
    )
}

fn pack_fields(
    map: &BTreeMap<String, RawOverride>,
    search: &[ColumnName],
    types: &[PgType],
) -> Result<FieldList, ErrorKind> {
    let mut entries: [Option<FieldEntry>; MAX_COLUMNS] = [None; MAX_COLUMNS];
    let mut count = 0usize;
    for (key, raw) in map {
        let name = ColumnName::parse(key)?;
        let word = search
            .iter()
            .zip(types.iter())
            .any(|(field, data_type)| *field == name && is_word_type(*data_type));
        if !word {
            return Err(ErrorKind::InvalidTuningField);
        }
        let max_typos = optional_range::<0, 2>(raw.0.max_typos)?;
        let Some(slot) = entries.get_mut(count) else {
            return Err(ErrorKind::TooManyColumns);
        };
        *slot = Some(FieldEntry {
            name,
            prefix: raw.0.prefix,
            full_tolerance: raw.0.full_tolerance,
            max_typos,
        });
        count = count.checked_add(1).ok_or(ErrorKind::TooManyColumns)?;
    }
    debug_assert!(count <= MAX_COLUMNS);
    debug_assert_eq!(count, map.len());
    Ok(FieldList { entries })
}
