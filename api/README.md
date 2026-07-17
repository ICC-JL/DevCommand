# DevCommand API — Deployment Notes

## Architecture
- `.NET 8 Minimal API` serves the React SPA statically and proxies GitHub API calls
- `SQLite + SQLCipher` for encrypted settings storage
- No authentication — internal single-user tool

## First-Time Setup

### 1. Create the encryption key directory
```powershell
New-Item -ItemType Directory -Path "C:\DevCommand\secrets" -Force
```

### 2. Verify appsettings.Production.json
Ensure `Database:KeyFilePath` points to a secure location outside the web root:
```json
{
  "Database": {
    "DbPath": "App_Data/devcommand.db",
    "KeyFilePath": "C:\\DevCommand\\secrets\\db.key"
  }
}
```

The app will auto-generate `db.key` on first run if it doesn't exist.

### 3. IIS Deployment
```powershell
cd api
dotnet publish -c Release -o C:\inetpub\wwwroot\DevCommand
```

### 4. IIS Site Configuration
- Create an IIS site pointing to the publish folder
- Ensure the App Pool identity has **Read** access to `C:\DevCommand\secrets\db.key`
- Ensure the App Pool identity has **Read/Write** access to the `App_Data` folder (for the SQLite DB)
- Install the **ASP.NET Core Hosting Bundle** if not already present

### 5. Firewall / Binding
- Bind the site to an internal URL (e.g., `https://devcommand.local`)
- Use a valid SSL certificate for internal HTTPS

## Local Development
```powershell
# Terminal 1 — build and serve frontend via backend
cd dashboard
npm run build
copy dist\* ..\api\wwwroot\* -Recurse -Force
cd ..\api
dotnet run
# Opens at https://localhost:5000
```

## API Endpoints
| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/api/health` | Liveness check |
| GET | `/api/settings` | Load settings (secrets masked) |
| POST | `/api/settings` | Save settings |
| POST | `/api/settings/test-connection` | Test integration connectivity |
| GET | `/api/github/repos` | List GitHub repos |
| GET | `/api/github/repos/{owner}/{repo}/pulls` | List open PRs |
| GET | `/api/github/repos/{owner}/{repo}/pulls/{number}` | PR detail |

## Security
- GitHub PAT is **never sent to the browser**
- All GitHub API calls are proxied server-side
- Database is encrypted with SQLCipher
- Encryption key lives outside the web root in `db.key`
