// Logica pura del backfill de analytics_cqrs.account_profile_mappings.
// ms-analytics solo crea el mapeo al consumir `profile.created` (que ms-profile emite al reclamar el
// username). Los perfiles ACTIVE anteriores a esa proyeccion no tienen fila y el dashboard les responde 403.

// Perfiles que habrian emitido `profile.created`: ACTIVE y con username.
export function eligibleProfiles(profiles) {
  return profiles.filter((p) => p.status === "ACTIVE" && p.username);
}

// Filas por insertar: elegibles cuyo profile_id aun no tiene mapeo. Idempotente por construccion.
export function planBackfill(profiles, existingProfileIds) {
  const existing = new Set(existingProfileIds);
  return eligibleProfiles(profiles).filter((p) => !existing.has(p.id));
}
