# Architecture rules
- Ethics Auditor uses a dedicated `/ethics-audit` workspace and SELECT-only evidence queries; do not reuse editable administrator tools.
- Auditor writes are denied by restrictive RLS policies on public application tables; UI gating alone is not authorization.
- Clinical processing functions reject signed-in Ethics Auditors before inference or persistence, while preserving the existing public intake contract.
- Public sandbox auditor access is available only while synthetic-only mode is enabled and no non-synthetic patients exist; retained audio access remains PI/Safety Monitor-only.
