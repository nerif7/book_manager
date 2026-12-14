use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Book {
    pub id: Option<i64>,
    pub isbn: Option<String>,
    pub title: String,
    pub author: Option<String>,
    pub publisher: Option<String>,
    pub year: Option<i32>,
    pub pages: Option<i32>,
    pub genre: Option<String>,
    pub cover_url: Option<String>,
    pub description: Option<String>,
    pub status: String,
    pub rating: Option<i32>,
    pub notes: Option<String>,
    pub series: Option<String>,
    pub volume: Option<f64>,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
}
