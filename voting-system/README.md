# Secure Online Voting System

A full-stack project demonstrating Information Security & Forensics concepts applied to an online voting system.

**Stack**
- Frontend: HTML, CSS, JavaScript (vanilla, SPA-style with hash routing)
- Backend: C# (.NET 8, ASP.NET Core Web API)
- Database: MySQL

---

## Security Features Implemented

| Concept | Implementation |
|---|---|
| Confidentiality | Vote choices are AES-encrypted before storage (`EncryptionService`) |
| Integrity | Each vote stores a SHA-256 hash for tamper verification |
| Authentication | JWT-based login; passwords hashed with BCrypt |
| Access Control | Role-based authorization (Voter vs Admin) via `[Authorize(Roles=...)]` |
| Audit Logs | All logins, registrations, votes, and admin actions logged to `audit_logs` |
| One Person, One Vote | Enforced via unique DB constraint + application checks |
| Secure DB Storage | Hashed passwords, encrypted votes, parameterized queries via EF Core |

---

## 1. Database Setup

1. Install MySQL Server.
2. Run the schema script:
   ```bash
   mysql -u root -p < database/schema.sql
   ```
3. (Optional) Update the seeded admin row's `password_hash` — generate a BCrypt hash for your chosen admin password and replace the placeholder in `schema.sql`, or simply register a normal user via the API and manually set `role_id = 2` for that user in the `users` table to make them an Admin.

---

## 2. Backend Setup (C# / ASP.NET Core)

Requires [.NET 8 SDK](https://dotnet.microsoft.com/download).

```bash
cd backend/SecureVoting

# Restore packages
dotnet restore

# Edit appsettings.json:
#  - ConnectionStrings:DefaultConnection -> your MySQL credentials
#  - Jwt:Key -> a long random secret (32+ chars)
#  - Encryption:AesKey -> exactly 32 characters
#  - Encryption:AesIV  -> exactly 16 characters

# Run the API (default: http://localhost:5000)
dotnet run
```

Swagger UI available at `http://localhost:5000/swagger` in development mode.

EF Core will map to the existing MySQL tables created by `schema.sql` — no migrations needed since the schema is provided directly.

---

## 3. Frontend Setup

The frontend is plain static HTML/CSS/JS — no build step required.

```bash
cd frontend
# Serve with any static server, e.g.:
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

> If your backend runs on a different host/port, update `API_BASE` in `frontend/api.js`.

---

## 4. Usage Flow

1. **Register** a new voter account (`/#/register`).
2. **Login** — voters land on the Elections page; admins land on the Dashboard.
3. **Admin**: Create an election with a start/end date and at least 2 candidates.
4. **Voter**: While the election is "Active", cast a vote (one vote per election, enforced server-side).
5. Once an election's end date passes, its status becomes "Closed" and results become viewable.
6. **Admin**: View live dashboard stats and the full audit log (forensics trail) under "Audit Logs".

---

## Project Structure

```
voting-system/
├── backend/
│   └── SecureVoting/
│       ├── Controllers/      (Auth, Elections, Votes, Admin)
│       ├── Models/            (Entities + DTOs)
│       ├── Data/              (EF Core DbContext)
│       ├── Services/          (Encryption, JWT, Audit)
│       ├── Program.cs
│       ├── appsettings.json
│       └── SecureVoting.csproj
├── frontend/
│   ├── index.html
│   ├── styles.css
│   ├── api.js
│   └── app.js
└── database/
    └── schema.sql
```
