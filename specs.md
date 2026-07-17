Unified Lead Developer Dashboard — Feature Plan (Refined v2)
Based on Decisions: No Auth, IIS, Read-Only, Single User, 3 AI Providers

1. Locked Decisions
   Table

# Decision Impact

1 No authentication for now No login flow, no SSO, no role management. App is open internally.
2 AI Providers: Kimi, OpenCode Go, OpenRouter AI Review module must support all three with a provider switcher.
3 Cases API: Read-Only Display and filter only. No create/update/close actions.
4 Outlook: Read-Only Inbox preview only. No send/reply/mark-as-read.
5 Hosting: IIS Deployed on internal IIS server. No cloud dependency.
6 Single user (you) No user management, no permissions, no team access.
7 Client Matrix has an API (same as Cases API) No manual entry needed. Data is fetched automatically. 2. Module Breakdown
MODULE A: Dashboard Hub (Home)
Purpose: One-screen summary of everything that needs attention today.
Features
Table
ID Feature Description
A-01 Summary Cards 4 cards: Open Cases Count, Open PRs Count, Unread Emails Count, Pending AI Reviews
A-02 Priority Alerts Banner highlighting critical items (e.g., "PR #342 — 3 days old", "Case #1101 — High Priority")
A-03 Recent Activity Feed Stream of latest events: new PR opened, case updated, email received, client version changed
A-04 Quick Actions Buttons: "Refresh All", "Go to PRs", "Go to Cases", "Go to Client Matrix"
A-05 Last Sync Timestamps Show when each data source was last refreshed (Cases API, GitHub, Outlook, Client Matrix)
A-06 Connection Status Bar Small indicators per integration: Green (live), Red (error), Yellow (slow).
MODULE B: Cases & CMS (Read-Only)
Purpose: Display support cases from your existing internal API. No edits.
Features
Table
ID Feature Description
B-01 Case List Paginated table: Case ID, Title, Client, Status, Priority, Assigned To, Last Updated
B-02 Advanced Filters Filter by: Status, Priority, Client Name, Date Range
B-03 Case Detail Panel Click a case to see full description, history, and related info in a side panel or modal
B-04 Full-Text Search Search across case titles and descriptions
B-05 Sortable Columns Click column headers to sort by ID, date, priority, status
B-06 Auto-Refresh Toggle Option to auto-refresh every X minutes or manual refresh only
B-07 Export List Download current filtered view as CSV
MODULE C: GitHub PR Management
Purpose: Monitor all pull requests across your organization's repositories.
Features
Table
ID Feature Description
C-01 Org PR List All open PRs across all repos: Repo, PR #, Title, Author, Branch, Created Date, Checks Status
C-02 PR Detail View Expand to see: description, changed files list, diff preview, comments, reviewers
C-03 Filtering & Sorting Filter by: Repository, Author, Status (Open / Draft / Closed), Review Status. Sort by age, title, author
C-04 PR Aging Color-coded: Green (< 1 day), Yellow (1–3 days), Red (> 3 days)
C-05 Direct GitHub Link One-click opens the PR in GitHub
C-06 Draft Toggle Include/exclude draft PRs
C-07 New PR Badge Indicator when new PRs appear since last refresh
C-08 PR Count by Repo Small summary: "5 repos, 12 open PRs"
MODULE D: AI Code Review
Purpose: On-demand AI review of PR diffs using Kimi, OpenCode Go, or OpenRouter.
Features
Table
ID Feature Description
D-01 AI Review Trigger Button on each PR: "Run AI Review"
D-02 Provider Switcher Dropdown: Kimi, OpenCode Go, OpenRouter. User picks which engine to use per review
D-03 Custom Prompts Pre-built prompts: "General Review", "Security Focus", "Performance Focus", "Acumatica Best Practices". Ability to add/edit custom prompts
D-04 Review Results Panel Formatted output: Summary, Critical Issues, Major Issues, Minor Suggestions, Code Snippets
D-05 Review History Log Log of all reviews: PR, provider used, prompt, timestamp, result summary. Re-run any past review
D-06 Copy / Export Copy review to clipboard or download as markdown
D-07 Usage Display Show token count or cost estimate per review (if provider returns it)
D-08 Post to GitHub Optional button to post the AI review as a PR comment (requires GitHub token with write scope)
D-09 Diff Preview Before Review Show the diff that will be sent to AI before confirming
MODULE E: Client Product Version Matrix (API-Driven)
Purpose: Display client CFM/PHILTAX versions automatically from your existing API.
Features
Table
ID Feature Description
E-01 Matrix Table Columns: Client Name, Current PHILTAX, Current CFM, Planned PHILTAX, Planned CFM
E-02 Auto-Fetch from API Pulls data automatically from your Cases API (same endpoint or related endpoint)
E-03 Upgrade Status Badge Visual indicator per row: "Up to Date", "Upgrade Planned", "Upgrade Overdue", "Version Gap"
E-04 Filtering Filter by: Product (PHILTAX only, CFM only), Version number, Upgrade status
E-05 Search Search by client name
E-06 Sortable Sort by client name or version number
E-07 Export to Excel Download current view as .xlsx
E-08 Client Detail Click a client to see: full version history, notes, related cases
E-09 Last Updated Timestamp Show when the API data was last fetched
MODULE F: Outlook Email (Read-Only Preview)
Purpose: Surface latest emails without leaving the dashboard. No actions.
Features
Table
ID Feature Description
F-01 Inbox List Latest 20 emails: Sender, Subject, Received Time, Preview snippet (first 100 chars)
F-02 Unread Indicator Bold subject + unread badge
F-03 Email Detail Click to read full email body (HTML rendered)
F-04 Folder Switch Toggle between Inbox, Sent, and other accessible folders
F-05 Search Emails Search by sender, subject, or keywords
F-06 Open in Outlook Deep link to open the specific email in Outlook Web App
F-07 Unread Count Badge Shown on the module nav and dashboard hub
F-08 Refresh Manual refresh button + optional auto-refresh every X minutes
F-09 Email Age Relative time: "5 min ago", "2 hours ago", "Yesterday"
MODULE G: Settings & Configuration
Purpose: Manage API keys, endpoints, and preferences. No user management needed.
Features
Table
ID Feature Description
G-01 Cases API Config Endpoint URL, API key (if any), timeout settings, test connection button
G-02 GitHub Config Organization name, Personal Access Token (PAT), repo list or "all repos" toggle
G-03 AI Provider Config Three sections: Kimi (API key, endpoint), OpenCode Go (API key, endpoint), OpenRouter (API key, model selection). Toggle active/inactive per provider
G-04 Outlook / Graph Config Microsoft Graph credentials, tenant ID, scopes (read-only mail)
G-05 Connection Health Test each connection and show: Green (OK), Red (fail), Yellow (slow). Show last successful sync time
G-06 Refresh Intervals Set how often each module auto-refreshes (e.g., Cases every 5 min, PRs every 2 min, Emails every 3 min)
G-07 Theme Toggle Light / Dark mode
G-08 Default Landing Page Choose which module opens on startup
G-09 AI Prompt Library Add, edit, delete custom review prompts. Set a default prompt
G-10 Notification Preferences Toggle on/off: new PR alerts, new case alerts, new email alerts
G-11 Export Settings Backup all config as JSON. Import settings back. 3. Cross-Cutting Features
Table
Feature Description
Global Search One search bar that searches across Cases, PRs, Clients, and Emails
Dark Mode Toggle between light and dark themes
Responsive Layout Works on desktop, tablet, and mobile browsers
Keyboard Shortcuts / = search, g + h = home, g + c = cases, g + p = PRs, g + m = matrix, g + e = emails, g + s = settings, r = refresh current view
Notification Center Bell icon dropdown: new PRs, case updates, unread emails, sync failures
Offline / Error Handling If an API fails, show cached data with a "Last Updated" timestamp and a retry button. Never crash the app.
Loading States Skeleton loaders or spinners while data is fetching
Auto-Refresh Per-module background refresh based on user-defined intervals 4. Non-Functional Requirements
Table
Category Requirement
Security API keys stored in appsettings.json or environment variables (not in code). HTTPS on IIS. No auth page, but app is internal-only.
Performance Dashboard loads in < 2 seconds. Each module loads in < 3 seconds. AI review results in < 30 seconds.
Reliability If GitHub is down → show cached PRs with timestamp. If Outlook fails → show error, keep other modules working.
Scalability Support: 50 repos, 500 open PRs, 100 clients, 10,000 cases.
Maintainability Each integration (Cases, GitHub, AI, Outlook, Matrix) is a separate module/service. Update one without breaking others. 5. Phased Rollout (Updated)
Phase 1: Foundation + Matrix (Week 1)
Dashboard Hub with summary cards and connection status
Client Product Matrix (auto-fetched from API)
Settings module with API config and connection testing
Dark mode and responsive layout
Phase 2: Cases + GitHub (Week 2)
Cases & CMS read-only list, filters, search, detail panel
GitHub PR list, filtering, aging, detail view
Global search across Cases and PRs
Phase 3: AI Review (Week 3)
AI Review module with Kimi, OpenCode Go, OpenRouter support
Custom prompts, review history, export
Post-to-GitHub option
Phase 4: Outlook + Polish (Week 4)
Outlook inbox preview, folder switching, search
Notification center, keyboard shortcuts
Export features (CSV, Excel), backup settings 6. Data Flow Summary
plain
┌─────────────────────────────────────────┐
│ Unified Dashboard (IIS) │
│ ┌─────────┐ ┌─────────┐ ┌────────────┐ │
│ │ Home │ │ Cases │ │ PRs │ │
│ │ Hub │ │ (API) │ │ (GitHub) │ │
│ └─────────┘ └─────────┘ └────────────┘ │
│ ┌─────────┐ ┌─────────┐ ┌────────────┐ │
│ │ Client │ │ AI │ │ Outlook │ │
│ │ Matrix │ │ Review │ │ (Graph) │ │
│ │ (API) │ │(3 prov) │ │ │ │
│ └─────────┘ └─────────┘ └────────────┘ │
│ ┌─────────┐ │
│ │Settings │ │
│ └─────────┘ │
└─────────────────────────────────────────┘
External Connections:
Cases API → Your internal API
Client Matrix API → Same internal API (or related endpoint)
GitHub → GitHub API (PAT)
AI Review → Kimi API / OpenCode Go API / OpenRouter API
Outlook → Microsoft Graph API (read-only mail) 7. Configuration Checklist (Before First Run)
Before the app can fetch data, you need to configure:
[ ] Cases API Endpoint — URL and key
[ ] Client Matrix Endpoint — URL (or same as Cases API)
[ ] GitHub PAT — with repo and read:org scopes
[ ] Kimi API Key — if using Kimi for AI review
[ ] OpenCode Go API Key — if using OpenCode Go
[ ] OpenRouter API Key — if using OpenRouter
[ ] Microsoft Graph Credentials — for Outlook read-only access
[ ] IIS Site Binding — internal URL and SSL cert
