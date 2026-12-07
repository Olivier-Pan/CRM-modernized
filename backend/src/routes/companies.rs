use axum::{
    extract::{Path, State},
    http::{StatusCode, HeaderMap}, 
    Json,
};
use serde::Deserialize;
use sqlx::QueryBuilder;
use std::sync::Arc;
use uuid::Uuid;
use rand::Rng;

use crate::{models::Company, state::AppState};

#[derive(Deserialize)]
pub struct CreateCompanyPayload {
    pub edition_id: Option<String>,
    pub name: String,
    pub logo_url: Option<String>,
}

#[derive(Deserialize)]
pub struct UpdateCompanyPayload {
    pub name: Option<String>,
    pub logo_url: Option<String>,
    pub sector: Option<String>,
    pub size: Option<String>,
    pub description: Option<String>,
    pub website: Option<String>,
    pub global_status: Option<String>,
    pub novatech_offer: Option<bool>,
    pub forum_contract_date: Option<String>,
    pub skip_activity_bump: Option<bool>,
}

pub async fn recompute_company_updated_at(
    pool: &sqlx::SqlitePool,
    company_id: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        UPDATE companies
        SET updated_at = MAX(
            COALESCE(created_at, ''),
            COALESCE(direct_updated_at, ''),
            COALESCE((SELECT MAX(COALESCE(updated_at, created_at)) FROM contacts WHERE company_id = companies.id), ''),
            COALESCE((SELECT MAX(created_at) FROM sharks WHERE company_id = companies.id), ''),
            COALESCE((SELECT MAX(created_at) FROM follow_ups WHERE company_id = companies.id), ''),
            COALESCE((SELECT updated_at FROM company_brochures WHERE company_id = companies.id AND updated_at IS NOT NULL AND TRIM(updated_at) != ''), '')
        )
        WHERE id = ?
        "#,
    )
    .bind(company_id)
    .execute(pool)
    .await?;
    Ok(())
}

#[derive(Deserialize)]
pub struct UpdateRemarkPayload {
    pub internal_remark: String,
    pub expected_internal_remark: String,
}

#[derive(serde::Serialize)]
pub struct ConflictResponse {
    pub current_internal_remark: Option<String>,
}

#[derive(serde::Deserialize)]
struct TokenClaims {
    sub: String,
}


#[derive(Debug, serde::Serialize, sqlx::FromRow)]
pub struct CompanyListItem {
    #[serde(flatten)]
    #[sqlx(flatten)]
    pub company: Company,
    pub brochure_filled: bool,
}

/// GET /api/companies
pub async fn list_companies(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<CompanyListItem>>, (StatusCode, String)> {
    let companies = sqlx::query_as::<_, CompanyListItem>(
        r#"
        SELECT c.*,
               EXISTS(
                   SELECT 1
                   FROM company_brochures b
                   WHERE b.company_id = c.id
                     AND b.updated_at IS NOT NULL
                     AND TRIM(b.updated_at) != ''
               ) AS brochure_filled
        FROM companies c
        ORDER BY c.updated_at DESC
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(companies))
}

/// GET /api/companies/:id
pub async fn get_company(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<Json<Company>, (StatusCode, String)> {
    let company = sqlx::query_as::<_, Company>(
        "SELECT * FROM companies WHERE id = ?"
    )
    .bind(&id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    match company {
        Some(c) => Ok(Json(c)),
        None => Err((StatusCode::NOT_FOUND, "Entreprise introuvable".to_string())),
    }
}

async fn extract_member_name(state: &Arc<AppState>, headers: &HeaderMap) -> Option<String> {
    let token = headers
        .get("Authorization")
        .and_then(|h| h.to_str().ok())
        .and_then(|h| h.strip_prefix("Bearer "))?;

    let sub = jsonwebtoken::decode::<TokenClaims>(
        token,
        &jsonwebtoken::DecodingKey::from_secret(state.config.jwt_secret.as_bytes()),
        &jsonwebtoken::Validation::default(),
    )
    .or_else(|_| {
        jsonwebtoken::decode::<TokenClaims>(
            token,
            &jsonwebtoken::DecodingKey::from_secret("SECRET_KEY".as_ref()),
            &jsonwebtoken::Validation::default(),
        )
    })
    .ok()?
    .claims
    .sub;

    sqlx::query_scalar::<_, String>("SELECT name FROM members WHERE id = ?")
        .bind(&sub)
        .fetch_optional(&state.db)
        .await
        .ok()
        .flatten()
}

/// POST /api/companies
pub async fn create_company(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<CreateCompanyPayload>,
) -> Result<(StatusCode, Json<Company>), (StatusCode, String)> {
    let id = Uuid::new_v4().to_string();
    let created_by = extract_member_name(&state, &headers).await;

    // Résout un edition_id valide (rattache par défaut à l'édition active)
    let valid_edition_id: Option<String> = match payload.edition_id.as_deref().map(str::trim) {
        Some(eid) if !eid.is_empty() => {
            let exists = sqlx::query_scalar::<_, String>("SELECT id FROM editions WHERE id = ?")
                .bind(eid)
                .fetch_optional(&state.db)
                .await
                .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

            if exists.is_some() {
                Some(eid.to_string())
            } else {
                sqlx::query_scalar::<_, String>("SELECT id FROM editions WHERE is_active = 1 LIMIT 1")
                    .fetch_optional(&state.db)
                    .await
                    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
            }
        }
        _ => sqlx::query_scalar::<_, String>("SELECT id FROM editions WHERE is_active = 1 LIMIT 1")
            .fetch_optional(&state.db)
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?,
    };

    let company_password = generate_company_password();

    sqlx::query(
        r#"
        INSERT INTO companies (id, edition_id, name, logo_url, global_status, company_password, created_by)
        VALUES (?, ?, ?, ?, 'ToContact', ?, ?)
        "#
    )
    .bind(&id)
    .bind(&valid_edition_id)
    .bind(&payload.name)
    .bind(&payload.logo_url)
    .bind(&company_password)
    .bind(&created_by)
    .execute(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let new_company = sqlx::query_as::<_, Company>(
        "SELECT * FROM companies WHERE id = ?"
    )
    .bind(&id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(new_company)))
}

/// PUT /api/companies/:id
pub async fn update_company(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap, // <-- NOUVEAU : On récupère les headers de la requête
    Path(id): Path<String>,
    Json(payload): Json<UpdateCompanyPayload>,
) -> Result<Json<Company>, (StatusCode, String)> {
    
    // 1. LIRE L'ÉTAT ACTUEL
    let current_company_result = sqlx::query_as::<_, Company>("SELECT * FROM companies WHERE id = ?")
        .bind(&id)
        .fetch_one(&state.db)
        .await;

    // 2. MISE À JOUR DYNAMIQUE
    let mut query = QueryBuilder::new("UPDATE companies SET ");
    let mut sep = query.separated(", ");
    let mut has_updates = false;

    if !payload.skip_activity_bump.unwrap_or(false) {
        sep.push("direct_updated_at = CURRENT_TIMESTAMP");
    }

    if let Some(v) = &payload.name { sep.push("name = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.logo_url { sep.push("logo_url = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.sector { sep.push("sector = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.size { sep.push("size = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.description { sep.push("description = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.website { sep.push("website = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.global_status { sep.push("global_status = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.novatech_offer { sep.push("novatech_offer = "); sep.push_bind_unseparated(v); has_updates = true; }
    if let Some(v) = &payload.forum_contract_date { sep.push("forum_contract_date = "); sep.push_bind_unseparated(v); has_updates = true; }

    if has_updates {
        query.push(" WHERE id = ");
        query.push_bind(&id);
        query.build().execute(&state.db).await.map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    }

    recompute_company_updated_at(&state.db, &id)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // 3. ENREGISTRER LE LOG D'ACTIVITÉ
    if let (Ok(current_company), Some(new_status)) = (current_company_result, &payload.global_status) {
        if current_company.global_status != *new_status {
            
            let mut member_name = "Un membre".to_string();

            // STRATÉGIE A : On lit le token JWT de la personne connectée (Toi !)
            if let Some(auth_header) = headers.get("Authorization").and_then(|h| h.to_str().ok()) {
                if auth_header.starts_with("Bearer ") {
                    let token = &auth_header[7..];
                    if let Ok(token_data) = jsonwebtoken::decode::<TokenClaims>(
                        token,
                        &jsonwebtoken::DecodingKey::from_secret("SECRET_KEY".as_ref()),
                        &jsonwebtoken::Validation::default(),
                    ) {
                        // On a ton ID ! On cherche ton vrai nom dans la base
                        if let Ok(Some(name)) = sqlx::query_scalar::<_, String>("SELECT name FROM members WHERE id = ?")
                            .bind(&token_data.claims.sub)
                            .fetch_optional(&state.db)
                            .await
                        {
                            member_name = name;
                        }
                    }
                }
            }

            // STRATÉGIE B (Secours) : Si pas de token, on cherche qui est le Shark assigné
            if member_name == "Un membre" {
                if let Ok(Some(name)) = sqlx::query_scalar::<_, String>(
                    "SELECT m.name FROM sharks s JOIN members m ON s.member_id = m.id WHERE s.company_id = ?"
                )
                .bind(&id)
                .fetch_optional(&state.db)
                .await
                {
                    member_name = name;
                }
            }

            // ÉCRITURE DU LOG
            let log_id = Uuid::new_v4().to_string();
            let _ = sqlx::query(
                "INSERT INTO activity_logs (id, member_name, company_name, old_status, new_status) VALUES (?, ?, ?, ?, ?)"
            )
            .bind(&log_id)
            .bind(&member_name)
            .bind(&current_company.name)
            .bind(&current_company.global_status)
            .bind(new_status)
            .execute(&state.db)
            .await;
        }
    }

    // 4. RÉCUPÉRATION ET RENVOI
    let updated_company = sqlx::query_as::<_, Company>("SELECT * FROM companies WHERE id = ?")
        .bind(&id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(updated_company))
}

/// DELETE /api/companies/:id
pub async fn delete_company(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let mut tx = state
        .db
        .begin()
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    sqlx::query("DELETE FROM follow_ups WHERE company_id = ?")
        .bind(&id)
        .execute(&mut *tx)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    sqlx::query("DELETE FROM sharks WHERE company_id = ?")
        .bind(&id)
        .execute(&mut *tx)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    sqlx::query("DELETE FROM contacts WHERE company_id = ?")
        .bind(&id)
        .execute(&mut *tx)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let result = sqlx::query("DELETE FROM companies WHERE id = ?")
        .bind(&id)
        .execute(&mut *tx)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if result.rows_affected() == 0 {
        return Err((StatusCode::NOT_FOUND, "Entreprise introuvable".to_string()));
    }

    tx.commit()
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

/// PUT /api/companies/:id/internal-remark
pub async fn update_internal_remark(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
    Json(payload): Json<UpdateRemarkPayload>,
) -> Result<Json<Company>, (StatusCode, Json<ConflictResponse>)> {
    let _lock = state.remark_write_lock.lock().await;

    let current_remark = sqlx::query_scalar::<_, Option<String>>(
        "SELECT internal_remark FROM companies WHERE id = ?"
    )
    .bind(&id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, Json(ConflictResponse { current_internal_remark: None })))?;

    let current_str = current_remark.clone().unwrap_or_default();
    
    if current_str != payload.expected_internal_remark {
        return Err((
            StatusCode::CONFLICT,
            Json(ConflictResponse { current_internal_remark: current_remark }),
        ));
    }

    sqlx::query("UPDATE companies SET internal_remark = ?, direct_updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(if payload.internal_remark.is_empty() { None } else { Some(&payload.internal_remark) })
        .bind(&id)
        .execute(&state.db)
        .await
        .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, Json(ConflictResponse { current_internal_remark: None })))?;

    recompute_company_updated_at(&state.db, &id)
        .await
        .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, Json(ConflictResponse { current_internal_remark: None })))?;

    let updated_company = sqlx::query_as::<_, Company>("SELECT * FROM companies WHERE id = ?")
        .bind(&id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, Json(ConflictResponse { current_internal_remark: None })))?;

    Ok(Json(updated_company))
}

const COMPANY_CODE_CHARSET: &[u8] =
    b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const COMPANY_CODE_LEN: usize = 12;

pub(crate) fn generate_company_password() -> String {
    let mut rng = rand::thread_rng(); // si tu es en rand 0.9+, remplace par rand::rng()
    (0..COMPANY_CODE_LEN)
        .map(|_| {
            let idx = rng.gen_range(0..COMPANY_CODE_CHARSET.len()); // en rand 0.9+ : rng.random_range(..)
            COMPANY_CODE_CHARSET[idx] as char
        })
        .collect()
}

pub(crate) async fn ensure_admin_staff(
    state: &Arc<AppState>,
    headers: &HeaderMap,
) -> Result<(), (StatusCode, String)> {
    let auth_header = headers
        .get("Authorization")
        .and_then(|h| h.to_str().ok())
        .ok_or((StatusCode::UNAUTHORIZED, "Token manquant".to_string()))?;

    let token = auth_header
        .strip_prefix("Bearer ")
        .ok_or((StatusCode::UNAUTHORIZED, "Format de token invalide".to_string()))?;

    if let Ok(claims) = crate::auth::jwt::validate_token(token, &state.config.jwt_secret) {
        if claims.role.eq_ignore_ascii_case("admin") {
            return Ok(());
        }
        return Err((
            StatusCode::FORBIDDEN,
            "Action réservée aux administrateurs".to_string(),
        ));
    }

    let token_data = jsonwebtoken::decode::<TokenClaims>(
        token,
        &jsonwebtoken::DecodingKey::from_secret("SECRET_KEY".as_ref()),
        &jsonwebtoken::Validation::default(),
    )
    .map_err(|_| (StatusCode::UNAUTHORIZED, "Token invalide ou expiré".to_string()))?;

    let role: Option<String> = sqlx::query_scalar("SELECT role FROM members WHERE id = ?")
        .bind(&token_data.claims.sub)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    match role {
        Some(r) if r.eq_ignore_ascii_case("admin") => Ok(()),
        Some(_) => Err((
            StatusCode::FORBIDDEN,
            "Action réservée aux administrateurs".to_string(),
        )),
        None => Err((StatusCode::UNAUTHORIZED, "Membre introuvable".to_string())),
    }
}

/// POST /api/companies/:id/regenerate-password (Admin uniquement)
pub async fn regenerate_password(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Company>, (StatusCode, String)> {
    ensure_admin_staff(&state, &headers).await?;
    let new_password = generate_company_password();

    sqlx::query("UPDATE companies SET company_password = ?, direct_updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(&new_password)
        .bind(&id)
        .execute(&state.db)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    recompute_company_updated_at(&state.db, &id)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let updated_company = sqlx::query_as::<_, Company>("SELECT * FROM companies WHERE id = ?")
        .bind(&id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(updated_company))
}
pub(crate) async fn backfill_missing_company_passwords(
    pool: &sqlx::SqlitePool,
) -> Result<usize, sqlx::Error> {
    let missing_ids: Vec<String> = sqlx::query_scalar(
        "SELECT id FROM companies WHERE company_password IS NULL OR TRIM(company_password) = ''",
    )
    .fetch_all(pool)
    .await?;

    let count = missing_ids.len();
    for company_id in missing_ids {
        let pwd = generate_company_password();
        sqlx::query("UPDATE companies SET company_password = ? WHERE id = ?")
            .bind(&pwd)
            .bind(&company_id)
            .execute(pool)
            .await?;
    }

    Ok(count)
}
