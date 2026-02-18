# RevPulse - Revenue Intelligence Platform

## Overview
RevPulse is a multi-tenant SaaS revenue intelligence platform designed to provide real-time forecasting, pipeline risk analysis, and comprehensive deal management. The platform aims to empower sales organizations with a unified view of their revenue operations, enabling data-driven decisions and improved forecast accuracy.

## User Preferences
- Registration requires distinct first name and last name fields
- Password fields have show/hide toggle (eye icon)
- Dashboard KPI cards are draggable (dnd-kit)
- Forecast page shows territory hierarchy with quota, closed won, committed/probable/upside pipeline, mathematical forecast (closed won + committed + probable), manual "My Call" entry with variance
- Opportunities are the lowest level entity: each has opportunityId, name, customerName, customerNumber, status (open/closed), iArr (dollars), forecastTag (committed/probable/upside)
- All open opportunities = pipeline, closed = closed won
- Mathematical forecast = closed won + committed + probable
- Design: Inter for UI, Outfit for headings, deep indigo/slate professional palette

## System Architecture
RevPulse is built as a full-stack application using React, Express, and PostgreSQL.
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Shadcn UI, TanStack Query, Wouter routing. Features include draggable KPI cards, sortable tables, customizable filter bars, and interactive charts with a modern aesthetic. UI elements leverage a deep indigo/slate professional palette with Inter for UI text and Outfit for headings.
- **Backend**: Express 5, TypeScript, utilizing express-session with a PostgreSQL session store for authentication. API routes are comprehensive, covering all frontend functionalities and administrative tasks.
- **Database**: PostgreSQL is the primary database, managed with Drizzle ORM. The data model is structured around opportunities, with extensive tables for forecasts, alerts, activities, notes, history, KPIs, quotas, personas, data uploads, and various Clari-specific ingest data.
- **Authentication**: Session-based authentication with scrypt password hashing ensures secure user access.
- **Key Features**:
    - **Dashboard**: Executive overview with draggable KPI cards, forecast trend charts, and at-risk deal identification.
    - **Forecasting**: Real-time forecast rollup by territory, including quota, pipeline breakdown, mathematical forecast, and manual call entry. Supports territory and account-level views, quarter selection, and advanced filtering.
    - **Forecast Bridge**: Compares any two time periods with waterfall charts and deal-level change tracking.
    - **Pipeline Inspection**: Detailed pipeline view with robust filtering and search capabilities.
    - **Account Management**: Identifies and manages "Ruby" (negative pipeline), "Emerald" (positive pipeline), and "Topaz" (stagnant pipeline) accounts with inline action plans and status tracking. Includes functional assignments for team collaboration and an AI-powered NLP theme summarization feature for cross-account analysis.
    - **Deal Management**: Detailed deal view with activities, notes, history, and risk analysis.
    - **Forecast Builder**: A workspace for intelligent forecast building with categories for Large Deals, Flow, Large DSC, risk flagging, and handicap adjustments. Offers editable handicaps for flow accounts. Dual-view mode (Deal Type / To Go). Quarter progress shows both Days elapsed and $ Pace (historical cumulative close curve). Historical close data tables support API-driven ingestion for continuous updates.
    - **Alerts & Signals**: System for managing real-time alerts and signals.
    - **Admin Center**: Comprehensive administration with user and role management, persona definitions, data upload capabilities (CSV/JSON), tenant settings, quota management, and risk rule configuration.

## Data Model & API Field Mapping
- **Reporting Quarter iARR** is the core iARR metric that all estimates are based on. It is prioritized in `getAmountWithBillingSegments()` over `iArr` (Segment Reporting Quarter iARR converted).
- **Billed iARR Best-Case Incremental** maps to the `iF` (incremental forecast) field and is used for flow-based forecasting.
- The `UPLOAD_HEADER_MAP` in `server/routes.ts` maps API/Salesforce header names to schema columns with case/spacing variant support and alphanumeric normalization.
- Safe numeric parsing (`safeFloat`, `safeInt`, `safeBool` helpers) preserves zero values and handles "false" booleans correctly.
- Account Dashboard uses query parameter routing: `/app/account?key=ACCOUNT_ID` (wouter path params had issues with the nested route structure).

## Recent Changes
- 2026-02-16: Added ~50 new fields to opportunities schema to match API test file headers (reportingQuarterIarr, billedIarrBestCaseIncremental, executiveOpportunitySponsor, renewalSpecialist, renewalAtRisk, renewalNotes, equityQuarterChurn, futureArrToRenew, lateArrToRenew, isPartnerSourced, renewalRiskAmount, clariScore, probabilityClose, etc.)
- 2026-02-16: Added comprehensive UPLOAD_HEADER_MAP entries for all new fields with variant spellings
- 2026-02-16: Updated iARR calculation to prioritize reportingQuarterIarr
- 2026-02-16: Fixed Account Dashboard routing to use query parameters instead of path parameters

- 2026-02-16: Added `accountArrData` table for separate Account ARR uploads (fields: Sfdc_UltimateParentAccountID, AccountUltimateParentName, AccountSfdcID, AccountName, OpportunityID, Geo, Area, Region, TerritoryName, ARR_CC_4Q26, AE, CSM, TAM, Exec Sponsor)
- 2026-02-16: Added "Account ARR Data" upload option in Admin Center Data Upload tab
- 2026-02-16: Updated Account Management (/api/ruby/accounts): ARR now sourced from accountArrData table, pipeline from opportunities table, joined by account/parent ID (union of both datasets)
- 2026-02-16: Added upload activation feature: `isActive` flag on dataUploads, `snapshotId` linking uploads to snapshots, POST /api/admin/uploads/:id/activate endpoint to restore data from snapshot, Admin UI shows Active badge and "Set as Active" button with confirmation
- 2026-02-16: Forecast Builder split Closed column into CWB/CWP, aligned stage-based categorization with Forecast/Finance Model, uses getOppIarr() consistently
- 2026-02-16: Added Small DSC category to Forecast Builder (negative totalForecast with abs value < DSC threshold); Large DSC = abs value >= threshold. Both categories have full expand/collapse, handicap support, and sort in Deal Type and To Go views. Grand totals include all 4 categories (Large Deals, Flow, Large DSC, Small DSC).
- 2026-02-16: Added global compact mode toggle (Minimize2/Maximize2 icon) next to theme toggle in header. Uses zoom 0.8 on main content area with tighter padding/spacing. Persisted in localStorage. CompactProvider context in `client/src/lib/compact.tsx`.

- 2026-02-17: Added Voice Brief feature to Dashboard: "Voice Brief" button generates an AI-spoken executive summary of forecast (total forecast, quota attainment, pipeline breakdown, top deals, at-risk deals) using OpenAI gpt-audio TTS (nova voice). Endpoint: GET /api/dashboard/voice-summary returns audio/mpeg.
- 2026-02-17: Added `snapshotSchedules` table and Snapshots tab in Admin Center with 52-week fiscal calendar grid, bulk apply, frequency dropdowns, enable/disable/delete controls
- 2026-02-17: Added Agent Action Library: `agentActionTemplates` and `agentActionRuns` tables for reusable AI-powered actions. Admin Center "Agent Actions" tab for CRUD management of templates with category, prompt instructions (supports {{placeholder}} substitution), active/inactive toggle. Account Dashboard "AI Agent Actions" card triggers actions against accounts using OpenAI gpt-4o-mini, stores run history, shows output in dialog with copy-to-clipboard. Seeded "Onboarding Welcome Email" template.

- 2026-02-17: Fixed Forecast (Call) widget: now dynamically computes current fiscal quarter from tenant config and pulls submitted My Call values from forecast_entries. Uses null-aware logic (shows myCall when entries exist, even if 0; falls back to mathForecast only when no entries submitted).
- 2026-02-17: Added dashboard filter bar with MultiSelectFilter components (Geo, Area, Stage, Forecast Category etc.), FilterCustomizer for toggling visible filters, and Clear All button. Filters apply to KPI and At-Risk endpoints. Visible filters persisted in localStorage.
- 2026-02-17: Fixed scrollbar styling: global thin dark scrollbar via * selector in CSS. Removed blue border-l-4 from AI Chat Panel, replaced with subtle matching border.
- 2026-02-17: Fixed upload activation/switching: snapshots are now created immediately after bulk insert during upload (compact format, stripping nulls/empty/id fields). Activate endpoint restores data from snapshot, strips identity `id` before insert. Graceful fallback when no snapshot exists. Admin create-snapshot endpoint added for backfilling legacy uploads. Bidirectional switching between uploads fully functional.
- 2026-02-17: Added Forecast Builder link from Forecast tab: territory rows (geo/area/region) show an ExternalLink icon on hover that navigates to /app/builder with auto-applied geo/area/region filter via query params.
- 2026-02-17: Added `employees` table with fields: country, workerId, fullName, workerStatus, workerType, businessTitle, jobTitle, jobProfile, jobFamily, jobFamilyGroup, jobLevel, managementChainLevel03-09, emailPrimaryWork. "Employee Data" upload option added to Admin Center with full header mapping.

- 2026-02-17: Account Management UI: restored Ruby/Emerald/Topaz as 3 static summary cards plus 1 dynamic card for Large Deals/All Accounts. Dynamic card has dropdown to switch between Large Deals and All Accounts views.
- 2026-02-17: Added `accountProductData` table (accountUltimateParentName, ultimateParentAccountId, total4qArr, rpaUnattended, rpaUser, ai, applicationTesting, support, other). "Product Info" upload option in Admin Center. Joined to accounts by ultimateParentAccountId.
- 2026-02-17: Account Management table now shows product type columns (RPA Unattended, RPA User, AI, App Test, Support, Other) instead of Territory column. Total 4Q ARR not repeated since $ARR column already shows it.

- 2026-02-17: Account Management: "More Views" card moved to first position (card 1), defaults to "All Accounts" on page load. Ruby/Emerald/Topaz remain as cards 2-4.
- 2026-02-17: Fixed account vs parent toggle totals: backend now returns `allAccounts` array (all merged accounts) instead of frontend building it from subsets. Ensures totals match regardless of groupBy mode.
- 2026-02-17: Added `agentType` field to agentActionTemplates schema ("account" | "territory"). Admin Center Agent Actions tab shows type selector and badge. Territory agents run across multiple accounts, Account agents run on single accounts.
- 2026-02-17: Added "Sales Acceleration Plan" seeded territory agent: reviews product portfolio and pipeline data, generates execution plan email with product adoption gaps, pipeline building actions, risk mitigation, and weekly cadence.
- 2026-02-17: Added Territory Agent Library box on Account Management page: shows territory agents as action buttons, runs them across visible accounts via POST /api/agent-actions/execute-territory. Output displayed in dialog with copy-to-clipboard.

- 2026-02-17: Added Sell More module: `sellMoreItems` table for human-in-the-loop AI action queue. Territory agent "AI & App Testing Expansion" identifies accounts with AI < 1% ARR and App Testing < 1% ARR, generates per-account personalized marketing messages via OpenAI. Messages queue in Sell More page (/app/sell-more) with Pending/Approved/Rejected tabs, inline approve/reject, preview dialog, copy-to-clipboard. Extensible for future agent-driven workflows.
- 2026-02-17: Territory Agent Library on Account Management page: sell_more category agents navigate to Sell More page instead of running inline.
- 2026-02-18: Sell More page redesign: dual-tab layout (Manager Commands + Action Items), KPI summary cards (pending/approved/rejected/campaigns), inline expand/collapse for message preview, campaign history with approval rate progress bars, recipient email input inline and in preview dialog, review mutation supports recipientEmails field.
- 2026-02-18: Added Challenges & Leaderboards module: `salesChallenges` and `challengeParticipants` tables. Create challenges with configurable metric (closed won iARR, pipeline created, deals closed, meetings booked, actions completed, custom), target value, date range, badge emoji/name, individual/team type. Users join challenges, update progress, earn badges when target reached. Leaderboard with ranked participants, progress bars, gold/silver/bronze styling. KPI cards (active, my challenges, badges earned, completed). Nav link in header.

## External Dependencies
- **PostgreSQL**: Primary database for all application data.
- **OpenAI**: Utilized for AI-powered NLP theme summarization in account functional assignments (specifically gpt-5.1). Also used for voice executive summary on dashboard (gpt-audio, nova voice).
- **Clari API**: Integrated for bulk data ingestion of opportunities, billing segments, opportunity splits, line items, and services budgets, expanding the core data model.
- **Salesforce**: Supports data upload with field mappings for Salesforce fields, indicating potential integration or data import compatibility.