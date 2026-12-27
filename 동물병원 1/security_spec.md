# Security Specification: Live Animal Center (리브 동물센터)

## 1. Data Invariants
- Every document ID across all collections must match `^[a-zA-Z0-9_\-]+$` (or valid username pattern `^[a-zA-Z0-9_\-\.]+$` for username-keyed collections) and stay bounded in length.
- No collection permits unbounded writes or unknown shadow fields (`keys().hasOnly(...)` and `keys().hasAll(...)` enforced).
- `staff` directory documents never contain `passwordHash` or `salt`, and only permit `role` values in `['staff', 'admin']`.
- `staff_auth/{username}` blocks `list` queries (`allow list: if false;`) to prevent credential enumeration; `update` is strictly limited to `role` only (`['staff', 'admin']`) so hashes, salts, and IDs remain immutable.
- `staff_activity/{username}` holds compact, non-sensitive live screen previews (`screenSnapshot <= 4000` bytes, `lastAction <= 200` chars) with server timestamps and bounded list queries (`limit <= 100`).
- `staff_locks/{username}` stores Super Admin remote error-code lockouts (`locked` boolean, `errorCode <= 40`, `errorMessage <= 300`) and bounds list queries (`limit <= 100`).
- `chat_messages` allows `senderRole` in `['superadmin', 'admin', 'staff']` and prohibits raw base64 payloads.
- Server timestamps (`request.time`) are mandatory for `createdAt` and `updatedAt`, and `createdAt` is immutable after creation.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail Validation)
1. **Shadow Field Injection on Animal**: `{ id: "a1", name: "보리", ..., isVerified: true }` -> Rejected by `hasOnly`.
2. **Role Escalation to `superadmin` on Staff Directory**: `{ role: "superadmin" }` -> Rejected by `in ['staff', 'admin']`.
3. **Credential Tampering on `staff_auth` Update**: Modifying `passwordHash` or `salt` during `update` -> Rejected by `affectedKeys().hasOnly(['role'])`.
4. **PII/Credential Enumeration**: `list` query on `/staff_auth` -> Rejected by `allow list: if false;`.
5. **Oversized `screenSnapshot` Flooding**: `screenSnapshot` > 4000 chars -> Rejected by `.size() <= 4000`.
6. **Password Leakage in `staff_activity`**: Extra field `password` on `/staff_activity/{u}` -> Rejected by `hasOnly`.
7. **Invalid `staff_locks` Type**: `{ locked: "yes" }` -> Rejected by `is bool`.
8. **Backdated Timestamp Spoofing**: `{ updatedAt: "2020-01-01T00:00:00Z" }` -> Rejected by `== request.time`.
9. **Immutable `createdAt` Tampering on Update**: Modifying `createdAt` -> Rejected by `incoming().createdAt == existing().createdAt`.
10. **Javascript/Data URI Injection in Chat `fileUrl`**: `{ fileUrl: "javascript:alert(1)" }` -> Rejected by prefix check.
11. **Unbounded List Scraping**: `getDocs(collection(db, 'staff_activity'))` without `limit(<=100)` -> Rejected by `request.query.limit <= 100`.
12. **Credential Storage in Public Staff Directory**: Adding `passwordHash` to `/staff/{id}` -> Rejected by `hasOnly`.
13. **Oversized WebRTC Signal Flooding**: `signals.payload` > 16000 chars -> Rejected by `.size() <= 16000`.
14. **Invalid Meeting Status/Signal Type**: `{ status: "hijacked" }` or `{ type: "exec" }` -> Rejected by enum check.
15. **Unbounded Signal List Query**: `signals` list without `limit(<=200)` -> Rejected by `request.query.limit <= 200`.
