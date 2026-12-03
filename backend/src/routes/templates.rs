use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::state::AppState;

#[derive(Debug, Deserialize)]
struct TokenClaims {
    pub sub: String,
    #[serde(default)]
    pub role: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
struct TemplateRow {
    pub id: String,
    pub channel: String,
    pub step: String,
    pub title: String,
    pub subject: String,
    pub body: String,
    pub max_chars: Option<i64>,
    pub sort_order: i64,
    pub updated_at: Option<String>,
    pub personal_subject: Option<String>,
    pub personal_body: Option<String>,
    pub personal_updated_at: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct MessageTemplateDto {
    pub id: String,
    pub channel: String,
    pub step: String,
    pub title: String,
    pub subject: String,
    pub body: String,
    pub max_chars: Option<i64>,
    pub sort_order: i64,
    pub updated_at: Option<String>,
    pub personal_subject: Option<String>,
    pub personal_body: Option<String>,
    pub personal_updated_at: Option<String>,
    pub has_personal_override: bool,
}

impl From<TemplateRow> for MessageTemplateDto {
    fn from(r: TemplateRow) -> Self {
        let has_personal_override = r.personal_body.is_some();
        Self {
            id: r.id,
            channel: r.channel,
            step: r.step,
            title: r.title,
            subject: r.subject,
            body: r.body,
            max_chars: r.max_chars,
            sort_order: r.sort_order,
            updated_at: r.updated_at,
            personal_subject: r.personal_subject,
            personal_body: r.personal_body,
            personal_updated_at: r.personal_updated_at,
            has_personal_override,
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct UpsertCommonTemplatePayload {
    pub channel: String,
    pub step: String,
    pub title: String,
    #[serde(default)]
    pub subject: String,
    pub body: String,
    pub max_chars: Option<i64>,
    #[serde(default)]
    pub sort_order: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpsertPersonalOverridePayload {
    #[serde(default)]
    pub subject: String,
    pub body: String,
}

struct StaffIdentity {
    member_id: String,
    is_admin: bool,
}

async fn extract_staff(
    state: &Arc<AppState>,
    headers: &HeaderMap,
) -> Result<StaffIdentity, (StatusCode, String)> {
    let auth_header = headers
        .get("Authorization")
        .and_then(|h| h.to_str().ok())
        .ok_or((StatusCode::UNAUTHORIZED, "Token manquant".to_string()))?;

    let token = auth_header
        .strip_prefix("Bearer ")
        .ok_or((StatusCode::UNAUTHORIZED, "Format de token invalide".to_string()))?;

    let (sub, token_role) =
        if let Ok(claims) = crate::auth::jwt::validate_token(token, &state.config.jwt_secret) {
            (claims.sub, Some(claims.role))
        } else {
            let data = jsonwebtoken::decode::<TokenClaims>(
                token,
                &jsonwebtoken::DecodingKey::from_secret("SECRET_KEY".as_ref()),
                &jsonwebtoken::Validation::default(),
            )
            .map_err(|_| (StatusCode::UNAUTHORIZED, "Token invalide ou expiré".to_string()))?;
            (data.claims.sub, data.claims.role)
        };

    if token_role
        .as_deref()
        .is_some_and(|r| r.eq_ignore_ascii_case("company"))
    {
        return Err((StatusCode::UNAUTHORIZED, "Accès réservé à l'équipe".to_string()));
    }

    let db_role: Option<String> = sqlx::query_scalar("SELECT role FROM members WHERE id = ?")
        .bind(&sub)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let effective_role = db_role
        .or(token_role)
        .ok_or((StatusCode::UNAUTHORIZED, "Membre introuvable".to_string()))?;
    let is_admin = effective_role.eq_ignore_ascii_case("admin");

    Ok(StaffIdentity {
        member_id: sub,
        is_admin,
    })
}

async fn fetch_one_for_member(
    pool: &sqlx::SqlitePool,
    template_id: &str,
    member_id: &str,
) -> Result<MessageTemplateDto, (StatusCode, String)> {
    let row = sqlx::query_as::<_, TemplateRow>(
        r#"
        SELECT
            t.id, t.channel, t.step, t.title, t.subject, t.body, t.max_chars, t.sort_order, t.updated_at,
            o.subject AS personal_subject,
            o.body AS personal_body,
            o.updated_at AS personal_updated_at
        FROM message_templates t
        LEFT JOIN member_template_overrides o
            ON o.template_id = t.id AND o.member_id = ?1
        WHERE t.id = ?2
        "#,
    )
    .bind(member_id)
    .bind(template_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
    .ok_or((StatusCode::NOT_FOUND, "Template introuvable".to_string()))?;

    Ok(row.into())
}

/// GET /api/templates
pub async fn list_templates(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<MessageTemplateDto>>, (StatusCode, String)> {
    let staff = extract_staff(&state, &headers).await?;

    let rows = sqlx::query_as::<_, TemplateRow>(
        r#"
        SELECT
            t.id, t.channel, t.step, t.title, t.subject, t.body, t.max_chars, t.sort_order, t.updated_at,
            o.subject AS personal_subject,
            o.body AS personal_body,
            o.updated_at AS personal_updated_at
        FROM message_templates t
        LEFT JOIN member_template_overrides o
            ON o.template_id = t.id AND o.member_id = ?1
        ORDER BY t.sort_order ASC, t.created_at ASC
        "#,
    )
    .bind(&staff.member_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(rows.into_iter().map(Into::into).collect()))
}

/// POST /api/templates (Admin uniquement)
pub async fn create_template(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<UpsertCommonTemplatePayload>,
) -> Result<(StatusCode, Json<MessageTemplateDto>), (StatusCode, String)> {
    let staff = extract_staff(&state, &headers).await?;
    if !staff.is_admin {
        return Err((
            StatusCode::FORBIDDEN,
            "Seuls les administrateurs peuvent publier un modèle commun".to_string(),
        ));
    }

    let title = payload.title.trim();
    let body = payload.body.trim();
    if title.is_empty() || body.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            "Le titre et le contenu du modèle sont obligatoires".to_string(),
        ));
    }

    let id = Uuid::new_v4().to_string();
    let max_order: i64 = sqlx::query_scalar("SELECT COALESCE(MAX(sort_order), 0) FROM message_templates")
        .fetch_one(&state.db)
        .await
        .unwrap_or(0);
    let sort_order = payload.sort_order.unwrap_or(max_order + 10);

    sqlx::query(
        r#"
        INSERT INTO message_templates (id, channel, step, title, subject, body, max_chars, sort_order, created_by)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
        "#,
    )
    .bind(&id)
    .bind(payload.channel.trim())
    .bind(payload.step.trim())
    .bind(title)
    .bind(payload.subject.trim())
    .bind(body)
    .bind(payload.max_chars)
    .bind(sort_order)
    .bind(&staff.member_id)
    .execute(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let created = fetch_one_for_member(&state.db, &id, &staff.member_id).await?;
    Ok((StatusCode::CREATED, Json(created)))
}

/// PUT /api/templates/:id (Admin uniquement)
pub async fn update_template(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<UpsertCommonTemplatePayload>,
) -> Result<Json<MessageTemplateDto>, (StatusCode, String)> {
    let staff = extract_staff(&state, &headers).await?;
    if !staff.is_admin {
        return Err((
            StatusCode::FORBIDDEN,
            "Seuls les administrateurs peuvent modifier un modèle commun".to_string(),
        ));
    }

    let title = payload.title.trim();
    let body = payload.body.trim();
    if title.is_empty() || body.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            "Le titre et le contenu du modèle sont obligatoires".to_string(),
        ));
    }

    let res = sqlx::query(
        r#"
        UPDATE message_templates
        SET channel = ?1,
            step = ?2,
            title = ?3,
            subject = ?4,
            body = ?5,
            max_chars = ?6,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?7
        "#,
    )
    .bind(payload.channel.trim())
    .bind(payload.step.trim())
    .bind(title)
    .bind(payload.subject.trim())
    .bind(body)
    .bind(payload.max_chars)
    .bind(&id)
    .execute(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if res.rows_affected() == 0 {
        return Err((StatusCode::NOT_FOUND, "Template introuvable".to_string()));
    }

    let updated = fetch_one_for_member(&state.db, &id, &staff.member_id).await?;
    Ok(Json(updated))
}

/// DELETE /api/templates/:id (Admin uniquement)
pub async fn delete_template(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let staff = extract_staff(&state, &headers).await?;
    if !staff.is_admin {
        return Err((
            StatusCode::FORBIDDEN,
            "Seuls les administrateurs peuvent supprimer un modèle commun".to_string(),
        ));
    }

    let res = sqlx::query("DELETE FROM message_templates WHERE id = ?1")
        .bind(&id)
        .execute(&state.db)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if res.rows_affected() == 0 {
        return Err((StatusCode::NOT_FOUND, "Template introuvable".to_string()));
    }

    Ok(StatusCode::NO_CONTENT)
}

/// PUT /api/templates/:id/override (Version personnelle privée du membre connecté)
pub async fn upsert_my_override(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<UpsertPersonalOverridePayload>,
) -> Result<Json<MessageTemplateDto>, (StatusCode, String)> {
    let staff = extract_staff(&state, &headers).await?;

    let body = payload.body.trim();
    if body.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            "Le texte de ta version personnelle ne peut pas être vide".to_string(),
        ));
    }

    let exists: Option<String> =
        sqlx::query_scalar("SELECT id FROM message_templates WHERE id = ?1")
            .bind(&id)
            .fetch_optional(&state.db)
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if exists.is_none() {
        return Err((StatusCode::NOT_FOUND, "Template introuvable".to_string()));
    }

    sqlx::query(
        r#"
        INSERT INTO member_template_overrides (member_id, template_id, subject, body, updated_at)
        VALUES (?1, ?2, ?3, ?4, CURRENT_TIMESTAMP)
        ON CONFLICT(member_id, template_id) DO UPDATE SET
            subject = excluded.subject,
            body = excluded.body,
            updated_at = CURRENT_TIMESTAMP
        "#,
    )
    .bind(&staff.member_id)
    .bind(&id)
    .bind(payload.subject.trim())
    .bind(body)
    .execute(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let updated = fetch_one_for_member(&state.db, &id, &staff.member_id).await?;
    Ok(Json(updated))
}

/// DELETE /api/templates/:id/override (Rétablir la version commune pour ce membre)
pub async fn delete_my_override(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<MessageTemplateDto>, (StatusCode, String)> {
    let staff = extract_staff(&state, &headers).await?;

    sqlx::query("DELETE FROM member_template_overrides WHERE member_id = ?1 AND template_id = ?2")
        .bind(&staff.member_id)
        .bind(&id)
        .execute(&state.db)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let updated = fetch_one_for_member(&state.db, &id, &staff.member_id).await?;
    Ok(Json(updated))
}
