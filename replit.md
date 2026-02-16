# RevPulse - Revenue Intelligence Platform

## Overview
RevPulse is a multi-tenant SaaS revenue intelligence platform that provides real-time forecasting, pipeline risk analysis, and deal management. Built with React + Express + PostgreSQL.

## Architecture
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Shadcn UI, TanStack Query, Wouter routing
- **Backend**: Express 5, TypeScript, express-session with PostgreSQL session store
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: Session-based with scrypt password hashing

## Key Pages
- `/` - Landing page
- `/auth/login` - Login
- `/auth/signup` - Register (first name, last name, email, password)
- `/app/onboarding` - Post-registration onboarding flow
- `/app/dashboard` - Executive overview with draggable KPI cards, forecast trend chart, at-risk deals
- `/app/forecast` - Forecast rollup by territory with quota, closed won, committed/probable/upside pipeline breakdown, math forecast, manual call entry
- `/app/bridge` - Forecast Bridge: compare any two time periods with waterfall chart and deal-level change tracking
- `/app/pipeline` - Pipeline inspection with filters and search
- `/app/ruby` - Ruby/Emerald/Topaz Account Management: Ruby (negative pipeline), Emerald (positive pipeline), Topaz (stagnant <3% pipeline) with inline action plans and status tracking
- `/app/deal/:id` - Deal detail with activities, notes, history, risk analysis
- `/app/builder` - Forecast Builder: workspace for building intelligent forecast with Large Deals, Flow, Large DSC categories, risk flagging, handicap adjustments, flow conversion analytics
- `/app/alerts` - Alerts & signals with read/unread management
- `/app/admin` - Admin Center with Permissions, Personas, Data Upload, General Settings, Salesforce tabs
- `/app/admin/risk-rules` - Risk scoring rules configuration
- `/app/admin/quotas` - Quota management by rep

## API Routes
- `POST /api/auth/register` - Register new user + tenant
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current session user
- `GET /api/dashboard/kpis` - Dashboard KPI calculations
- `GET /api/dashboard/trend` - KPI trend snapshots
- `GET /api/dashboard/at-risk` - At-risk deals
- `GET /api/opportunities` - All opportunities for tenant
- `GET/PATCH /api/opportunities/:id` - Single opportunity
- `GET /api/opportunities/:id/activities` - Deal activities
- `GET/POST /api/opportunities/:id/notes` - Deal notes
- `GET /api/opportunities/:id/history` - Deal change history
- `GET /api/forecast/territories` - Forecast territory hierarchy
- `GET/POST /api/forecast/entries` - Forecast manual entries
- `GET/POST /api/forecast/snapshots` - Forecast snapshots (capture current state)
- `GET /api/forecast/bridge?from=X&to=Y` - Bridge comparison between two snapshots
- `GET/PATCH /api/alerts` - Alerts management
- `GET/PATCH /api/tenant` - Tenant settings
- `GET/PATCH /api/quotas` - Quota management
- `GET /api/admin/users` - List tenant users (admin only)
- `PATCH /api/admin/users/:id/role` - Update user role (admin only)
- `DELETE /api/admin/users/:id` - Remove user (admin only)
- `GET/POST /api/admin/personas` - Persona CRUD (admin only)
- `PATCH/DELETE /api/admin/personas/:id` - Update/delete persona (admin only)
- `GET /api/admin/uploads` - Upload history (admin only)
- `POST /api/admin/upload` - Bulk data upload with CSV/JSON (admin only)
- `GET /api/ruby/accounts` - Ruby accounts (aggregated by threshold)
- `POST /api/ruby/action-plans` - Upsert action plan for account
- `PATCH /api/ruby/action-plans/:id` - Update action plan
- `GET /api/forecast-builder/data` - Forecast builder workspace data (large deals, flow, DSC with adjustments)
- `POST /api/forecast-builder/settings` - Save builder thresholds and conversion rate
- `POST /api/forecast-builder/adjustment` - Save risk flag/handicap for an account
- `GET /api/forecast-builder/adjustments` - Get all adjustments for a quarter
- `POST /api/seed` - Seed demo data
- `POST /api/clari/ingest/opportunities` - Bulk ingest opportunities from Clari
- `POST /api/clari/ingest/billing-segments` - Bulk ingest billing segments from Clari
- `POST /api/clari/ingest/splits` - Bulk ingest opportunity splits from Clari
- `POST /api/clari/ingest/line-items` - Bulk ingest opportunity line items from Clari
- `POST /api/clari/ingest/services-budgets` - Bulk ingest services budgets from Clari
- `GET /api/clari/status` - Returns counts of ingested Clari data

## Database Tables
users, tenants, opportunities, forecast_entries, forecast_territories, forecast_snapshots, alerts, activities, deal_notes, deal_history, kpi_snapshots, quotas, personas, data_uploads, ruby_action_plans, forecast_builder_adjustments, forecast_builder_settings, account_functional_assignments, billing_segments, opportunity_splits, opportunity_line_items, services_budgets

## User Preferences
- Registration requires distinct first name and last name fields
- Password fields have show/hide toggle (eye icon)
- Dashboard KPI cards are draggable (dnd-kit)
- Forecast page shows territory hierarchy with quota, closed won, committed/probable/upside pipeline, mathematical forecast (closed won + committed + probable), manual "My Call" entry with variance
- Opportunities are the lowest level entity: each has opportunityId, name, customerName, customerNumber, status (open/closed), iArr (dollars), forecastTag (committed/probable/upside)
- All open opportunities = pipeline, closed = closed won
- Mathematical forecast = closed won + committed + probable
- Design: Inter for UI, Outfit for headings, deep indigo/slate professional palette

## Recent Changes
- 2026-02-15: Full-stack implementation - PostgreSQL database, session auth, all API routes, seed data system
- 2026-02-15: Frontend connected to real API via TanStack Query
- 2026-02-15: Manual forecast entry with variance calculation against mathematical commit
- 2026-02-15: Draggable dashboard KPI cards with dnd-kit
- 2026-02-15: Admin Center with Permissions (role-based user management), Personas (archetype definitions), Data Upload (CSV/JSON bulk import)
- 2026-02-15: Restructured data model around opportunities with opportunityId, customerName/Number, status (open/closed), iArr, forecastTag (committed/probable/upside)
- 2026-02-15: Forecast page rebuilt with territory rollup showing quota, closed won, committed, probable, upside, total pipeline, math forecast
- 2026-02-15: Dev mode auth bypass (DEV_SKIP_AUTH env var) for rapid iteration
- 2026-02-15: Forecast Bridge page - compare two forecast snapshots with waterfall chart and deal-level change tracking
- 2026-02-15: Ruby Account Management - high-value accounts with inline action plans, configurable $ARR threshold in admin
- 2026-02-16: Forecast page drill-down: click any leaf territory to expand and see individual opportunities with amounts in correct category columns
- 2026-02-16: Forecast page sortable columns: all column headers clickable for ascending/descending sort with visual indicators, applies at territory and opportunity levels
- 2026-02-16: New API endpoint GET /api/forecast/territories/:territoryId/opportunities for territory-level opportunity data
- 2026-02-16: Quarter selector on Forecast tab - generates fiscal quarters from tenant fiscal_year_start, filters opportunities by close_date range, handles Excel serial dates
- 2026-02-16: Customizable filter bar on Forecast page - 12 filterable columns (territory geo/area/region, stage, forecast category, type, deal types, account/parent names, billing cycle, currency), multi-select dropdowns with search, filter customizer panel, localStorage persistence for visible filter preferences, filters applied to territory aggregation and drill-down
- 2026-02-16: Forecast snapshot deletion restricted to admin-only (backend requireAdmin middleware + UI conditional)
- 2026-02-16: Forecast "Collapse All" button - collapses all expanded territory drill-downs with one click
- 2026-02-16: My Call formatting - displayed with commas/no decimals, click-to-edit. Child call roll-up summary row shown below parent territories
- 2026-02-16: Ruby/Emerald/Topaz accounts - Ruby = ARR >= threshold AND negative pipeline, Emerald = ARR >= threshold AND positive pipeline, Topaz = ARR >= topaz threshold AND (pipeline == 0 OR |pipeline| < 3% of ARR). Separate admin thresholds for Ruby/Emerald and Topaz. Pipeline sum shown next to each account. Quarter filter added. Hover tooltip shows account number with copy button
- 2026-02-16: Forecast Opportunity/Account view toggle - Account view shows Region → Account → Opportunity drill-down hierarchy. New API endpoints `/api/forecast/account-view` and `/api/forecast/account-view/:accountId/opportunities`. Toggle with Building2/LayoutList icons
- 2026-02-16: Ruby/Emerald/Topaz accounts sortable columns (name, ARR, pipeline, territory, CSM, status) and customizable filter bar (territory, status, CSM, tier). Filters support multi-select with search, localStorage persistence for visible filter preferences, and real-time filtering of displayed accounts
- 2026-02-16: Account view full hierarchy - 4-level: Geo → Area → Region → Account → Opportunity drill-down. Globe icon for geo level, Users for area/region, Building2 for accounts. Opportunity count badge on each account row
- 2026-02-16: Renamed "Ruby Accounts" nav tab to "Account Management"
- 2026-02-16: Finance Model View on Forecast page - Sales View / Finance Model View toggle (visible only in Account View). Classifies accounts into 4 categories: Large Deals (positive iARR >= threshold), Flow Deals (positive < threshold), Large DSC (negative iARR, abs >= threshold), Small DSC (negative, abs < threshold). User-adjustable thresholds defaulting to $100K. New API endpoint `/api/forecast/finance-model-view`. 4-panel layout with Geo → Area → Region → Account hierarchy in each category
- 2026-02-16: Large Deals category added to Account Management page - uses same logic as Finance Model View Large Deals (total forecast = closed + commit + probable iARR >= deal threshold, positive only, $100K default). Can overlap with Ruby/Emerald/Topaz. New tab button, summary card, and table with "Total Forecast" column header
- 2026-02-16: Account vs Parent Account toggle on both Forecast (Finance Model View) and Account Management tabs. groupBy=account|parent query param on `/api/forecast/finance-model-view` and `/api/ruby/accounts`. When both tabs use the same grouping, Large Deals numbers align exactly
- 2026-02-16: Forecast Builder redesign - sortable columns on all tables, inline handicap editing (click to edit directly in row), risk flag as indicator (not popup), closed deals collapsed into 1 drillable summary row per category, flow section uses 25%-increment threshold buckets with per-deal counts and conversion rates, geo/area/territory filter bar, grand total row replacing redundant summary card
- 2026-02-16: Account functional assignments - database table for CS, TAM, Product, Services, Marketing, Exec1, Exec2 per account. API endpoints for CRUD operations. Expandable rows in Account Management showing 7-column functional grid with preset actions and person tagging
- 2026-02-16: My Actions page - read-only view showing accounts where user is tagged as functional owner, filterable by function type, with AI-powered NLP theme summarization via OpenAI
- 2026-02-16: NLP summarization endpoint `/api/account-assignments/summarize` using OpenAI gpt-5.1 for cross-account theme analysis, priority identification, and gap detection
- 2026-02-16: Account Dashboard/Workspace page at `/app/account/:accountKey` - shows account KPIs (closed won, committed, probable, upside, pipeline, math forecast), action plan management, opportunity list, and functional owner cards (CS, TAM, Product, Services, Marketing, Exec1, Exec2). 2-way sync with Account Management tab via shared API endpoints and TanStack Query invalidation. Clickable account names in Account Management navigate to dashboard
- 2026-02-16: Flow section editable handicap in Forecast Builder - per-account conversion rate or open pipeline override. Click handicap cell on flow account to toggle between Conv % and Pipeline $ modes. Backend stores flowConversionOverride and flowPipelineOverride in forecast_builder_adjustments. Overrides recalculate per-account forecast and roll up to flow total
- 2026-02-16: Clari API integration - expanded opportunities table with 65+ new columns (account-level, financial, metadata, territory, partner, classification fields). Created 4 new tables: billing_segments (89 cols), opportunity_splits (7 cols), opportunity_line_items (13 cols), services_budgets (10 cols). 6 new Clari ingest API endpoints for bulk data import. Upload header mapping expanded with 66 new Clari/Salesforce field mappings. Admin upload UI supports all new data types
- 2026-02-16: Forecast aggregation now uses billing_segment billed_iarr as primary iARR source when billing segment data exists, with automatic fallback to opportunity-level iArr for backward compatibility. Applied across all 7 forecast endpoints (dashboard KPIs, forecast territories, territory opportunities, account view, account opportunities, finance model view, forecast builder)
