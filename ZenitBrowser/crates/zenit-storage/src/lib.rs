//! ZenitBrowser Shared Storage Layer.
//!
//! # Responsibility
//! - Schema-versioned SQLite persistence for bookmarks, history, sessions, settings,
//!   and per-site permissions completely decoupled from the rendering vendor.
//! - Private sessions operate strictly in memory and never write to disk.
//! - Portable JSON export/import for migrating across OS platforms.

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use thiserror::Error;

pub const CURRENT_SCHEMA_VERSION: i64 = 1;

#[derive(Debug, Error)]
pub enum StorageError {
    #[error("SQLite error: {0}")]
    Sql(#[from] rusqlite::Error),
    #[error("Serialization error: {0}")]
    Json(#[from] serde_json::Error),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BookmarkRecord {
    pub id: String,
    pub title: String,
    pub url: String,
    pub folder: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HistoryRecord {
    pub id: String,
    pub title: String,
    pub url: String,
    pub visited_at: i64,
}

pub struct ZenitStorage {
    conn: Connection,
}

impl ZenitStorage {
    /// Opens a persistent database file and runs idempotent schema migrations.
    pub fn open_persistent(path: &str) -> Result<Self, StorageError> {
        let conn = Connection::open(path)?;
        let storage = Self { conn };
        storage.migrate()?;
        Ok(storage)
    }

    /// Creates an ephemeral in-memory database suitable for private browsing sessions.
    pub fn open_private_ephemeral() -> Result<Self, StorageError> {
        let conn = Connection::open_in_memory()?;
        let storage = Self { conn };
        storage.migrate()?;
        Ok(storage)
    }

    fn migrate(&self) -> Result<(), StorageError> {
        self.conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                applied_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS bookmarks (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                folder TEXT NOT NULL DEFAULT 'General',
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS history (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                visited_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                active_tab_id TEXT,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tabs (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                position INTEGER NOT NULL,
                FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS permissions (
                origin TEXT NOT NULL,
                kind TEXT NOT NULL,
                decision TEXT NOT NULL,
                PRIMARY KEY(origin, kind)
            );
            ",
        )?;

        self.conn.execute(
            "INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?1, strftime('%s','now'))",
            params![CURRENT_SCHEMA_VERSION],
        )?;
        Ok(())
    }

    pub fn add_bookmark(&self, record: &BookmarkRecord) -> Result<(), StorageError> {
        self.conn.execute(
            "INSERT OR REPLACE INTO bookmarks (id, title, url, folder, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![record.id, record.title, record.url, record.folder, record.created_at],
        )?;
        Ok(())
    }

    pub fn list_bookmarks(&self) -> Result<Vec<BookmarkRecord>, StorageError> {
        let mut stmt = self.conn.prepare(
            "SELECT id, title, url, folder, created_at FROM bookmarks ORDER BY created_at DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(BookmarkRecord {
                id: row.get(0)?,
                title: row.get(1)?,
                url: row.get(2)?,
                folder: row.get(3)?,
                created_at: row.get(4)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(StorageError::from)
    }

    pub fn record_history(&self, record: &HistoryRecord) -> Result<(), StorageError> {
        self.conn.execute(
            "INSERT INTO history (id, title, url, visited_at) VALUES (?1, ?2, ?3, ?4)",
            params![record.id, record.title, record.url, record.visited_at],
        )?;
        Ok(())
    }

    pub fn export_bookmarks_json(&self) -> Result<String, StorageError> {
        let bookmarks = self.list_bookmarks()?;
        Ok(serde_json::to_string_pretty(&bookmarks)?)
    }
}
