//! Bounded ASCII identifiers.

use std::fmt;

use crate::error::ErrorKind;
use crate::{MAX_COLUMN_CHARS, MAX_TABLE_CHARS};

// Widening `u8` to `usize` cannot truncate. `usize::from` is not stably const.
const COLUMN_CAP: usize = MAX_COLUMN_CHARS as usize;
const TABLE_CAP: usize = MAX_TABLE_CHARS as usize;

#[derive(Clone, Copy, Eq, PartialEq)]
struct FixedAscii<const CAP: usize> {
    bytes: [u8; CAP],
    len: u8,
}

impl<const CAP: usize> FixedAscii<CAP> {
    fn parse(value: &str, limit: u8) -> Result<Self, ErrorKind> {
        const {
            assert!(CAP > 0, "name capacity is zero");
            assert!(CAP <= 255, "name length must fit in u8");
        }
        debug_assert!(usize::from(limit) <= CAP);
        let bytes = value.as_bytes();
        if bytes.is_empty()
            || bytes.len() > usize::from(limit)
            || bytes.len() > CAP
            || !is_ident(bytes)
        {
            return Err(ErrorKind::Identifier { limit });
        }
        let mut stored = [0u8; CAP];
        let Some(dest) = stored.get_mut(..bytes.len()) else {
            return Err(ErrorKind::Identifier { limit });
        };
        dest.copy_from_slice(bytes);
        let Ok(len) = u8::try_from(bytes.len()) else {
            return Err(ErrorKind::Identifier { limit });
        };
        Ok(Self { bytes: stored, len })
    }

    fn as_str(&self) -> &str {
        let end = usize::from(self.len);
        let Some(bytes) = self.bytes.get(..end) else {
            debug_assert!(end <= CAP, "stored name length exceeds capacity");
            return "";
        };
        debug_assert!(bytes.is_ascii(), "stored name is not ASCII");
        std::str::from_utf8(bytes).unwrap_or("")
    }
}

fn is_ident(bytes: &[u8]) -> bool {
    let Some((&first, rest)) = bytes.split_first() else {
        return false;
    };
    first.is_ascii_lowercase()
        && rest
            .iter()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || *byte == b'_')
}

/// A validated key or column name.
///
/// The text is lowercase ASCII, starts with a letter, and contains at most
/// [`MAX_COLUMN_CHARS`](crate::MAX_COLUMN_CHARS) letters, digits, and underscores.
#[derive(Clone, Copy, Eq, PartialEq)]
pub struct ColumnName {
    inner: FixedAscii<COLUMN_CAP>,
}

impl ColumnName {
    pub(crate) fn parse(value: &str) -> Result<Self, ErrorKind> {
        FixedAscii::parse(value, MAX_COLUMN_CHARS).map(|inner| Self { inner })
    }

    /// Borrows the name.
    ///
    /// # Allocation
    ///
    /// Does not allocate.
    #[must_use]
    pub fn as_str(&self) -> &str {
        self.inner.as_str()
    }
}

impl fmt::Debug for ColumnName {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_tuple("ColumnName")
            .field(&self.as_str())
            .finish()
    }
}

/// A validated public table name of at most [`MAX_TABLE_CHARS`] characters.
#[derive(Clone, Copy, Eq, PartialEq)]
pub(crate) struct TableName {
    inner: FixedAscii<TABLE_CAP>,
}

impl TableName {
    pub(crate) fn parse(value: &str) -> Result<Self, ErrorKind> {
        FixedAscii::parse(value, MAX_TABLE_CHARS).map(|inner| Self { inner })
    }
}

impl fmt::Debug for TableName {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_tuple("TableName")
            .field(&self.inner.as_str())
            .finish()
    }
}
