# RevPulse - Revenue Intelligence Platform

## Overview
RevPulse is a multi-tenant SaaS revenue intelligence platform designed to provide real-time forecasting, pipeline risk analysis, and comprehensive deal management. It offers a unified view of revenue operations, enabling data-driven decisions and improved forecast accuracy for sales organizations. The platform aims to be a comprehensive solution for managing and optimizing sales revenue.

## User Preferences
- Registration requires distinct first name and last name fields
- Password fields have show/hide toggle (eye icon)
- Dashboard KPI cards are draggable (dnd-kit)
- Forecast page shows territory hierarchy with quota, closed won, committed/probable/upside pipeline, mathematical forecast (closed won + committed + probable), manual "My Call" entry with variance
- Opportunities are the lowest level entity: each has opportunityId, name, customerName, customerNumber, status (open/closed), iArr (dollars), forecastTag (committed/probable/upside)
- Deals group opportunities: parentDealOppId links child opps to a deal (isDeal=true). Nested group rendering in AE Workspace with expand/collapse. Removing an opp from a deal recalculates deal total. KPI totals exclude child opps to prevent double-counting. Default login password: betatest321
- All open opportunities = pipeline, closed = closed won
- Mathematical forecast = closed won + committed + probable
- Design: Inter for UI, Outfit for headings, deep indigo/slate professional palette
- App defaults to AE Workspace for AE persona users, Dashboard for others (/app redirects based on allowedNavItems)
- 3-level density mode: Standard (no zoom), Compact (0.8x zoom), Ultra Compact (0.65x zoom) — stored in localStorage as compactLevel
- User assignment requires employees from uploaded employee dataset, matched by email to system accounts

## System Architecture
RevPulse is built as a full-stack application using React, Express, and PostgreSQL.
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Shadcn UI, TanStack Query, Wouter routing. It features draggable KPI cards, sortable tables, customizable filter bars, interactive charts, and a modern aesthetic with a deep indigo/slate professional palette.
- **Backend**: Express 5, TypeScript, utilizing express-session with a PostgreSQL session store for authentication and comprehensive API routes.
- **Database**: PostgreSQL is the primary database, managed with Drizzle ORM. The data model includes tables for opportunities, forecasts, alerts, activities, notes, history, KPIs, quotas, personas, data uploads, and Clari-specific ingest data.
- **Authentication**: Session-based authentication with scrypt password hashing.
- **Key Features**:
    - **Dashboard**: Executive overview with draggable KPI cards, forecast trend charts, and at-risk deal identification. Includes a "Voice Brief" feature for AI-spoken executive summaries.
    - **Forecasting**: Real-time forecast rollup by territory, supporting various views and manual call entries.
    - **Forecast Bridge**: Compares time periods with waterfall charts and deal-level change tracking.
    - **Pipeline Inspection**: Detailed pipeline view with filtering and search.
    - **Account Management**: Identifies and manages "Ruby," "Emerald," and "Topaz" accounts with action plans, status tracking, functional assignments, and AI-powered NLP theme summarization. Features account-level and territory-level AI agent actions. Includes SWAT Team war rooms for high-priority accounts.
    - **SWAT Teams**: Cross-functional war rooms for high-priority accounts. Each SWAT team has status (RED/YELLOW/GREEN), client sentiment, executive brief/ask/sponsor, risk register with exec owners, workstreams with subtask checklists, team roster with roles, and AI-generated daily digest summaries. Accessible from Account Dashboard and visible in territory-level overview on Account Management page.
    - **Deal Coaching & Competitive Analysis**: AI-powered deal agents with two modes — Deal Coach (structured deal review with phases, scorecard generation) and Competitive Analysis (incumbent landscape mapping, replaceability assessment, wedge use-case selection, displacement plays, switching barrier analysis, timing/trigger assessment). Both agents use streaming chat with session persistence and scorecard/assessment generation. Agent type stored per session for history tracking.
    - **Deal Management**: Detailed deal view with activities, notes, history, and risk analysis.
    - **Forecast Builder**: A workspace for intelligent forecast building with categories (Large Deals, Flow, Large DSC, Small DSC), risk flagging, handicap adjustments, and dual-view modes.
    - **Alerts & Signals**: System for real-time alert management.
    - **Admin Center**: Comprehensive administration for user/role management, persona definitions, data uploads (CSV/JSON for opportunities, account ARR, employee, product info), tenant settings, quota management, risk rule configuration, and snapshot management. Includes a robust permission system based on territory levels and persona capabilities.
    - **Challenges & Leaderboards**: Gamification module for sales challenges with configurable metrics, participant tracking, and leaderboards.
    - **AE Workspace**: Dedicated landing page for Account Executives (first item in navigation bar) with four tabs: My Accounts (collapsible AI portfolio summary as flowing paragraphs, KPI cards, searchable account list with tier badges + actions count column, click-through navigation to Account Dashboard), My Deals (AI "Manager's Perspective" activity summary card highlighting stale/active deals, opportunities with inline deal coaching panel, deal grouping/creation with clean indentation using vertical connector lines, filters, clickable rows open deal inspection overlay, toggle-based selection mode for checkboxes), Forecast & Calendar (quarter selector tabs, 4 KPI cards: Math Forecast/My Call/Variance/Deal Coverage, per-quarter iARR call inputs in summary strip with Full Year totals, category filter bar, flat filterable deals table with AI Risk column placeholder, clickable rows open deal inspection), and Voice of the Field (QMI interview system). Deal Inspection Panel: bottom-sheet overlay (80vh, scrollable) with tabs for Overview, Activity, Notes, History — fetches data from /api/opportunities endpoints. Search bar positioned in header next to "AE Workspace" title (visible only on My Accounts and My Deals tabs). AE login defaults to AE Workspace.
    - **Account Sales Plan**: Strategic planning tab within Account Dashboard (alongside existing Overview and SWAT Team tabs). Contains Account Thesis (editable bullet points), 12-Month Target Outcome, Top 3 Value Plays, Next 30-Day Objective, Top 5 Risks & Mitigations, and Sales Plays checklist (sourced from leader-managed library). Features dual-mode: Account Planning Agent (AI coach that guides AEs through building a strong plan conversationally with streaming responses, one question at a time) and Manual Edit (direct form editing with "Generate JSON Summary" export). Account Planning Agent uses gpt-4o-mini for fast responses with account context; when plan is generated it auto-populates the Edit Plan form.
    - **Mgr Workspace** (formerly "Sell More"): AI-driven action queue with 6 tabs: Call to Action (campaign creation with action type selector [Sales Play/Ops and Data/Education/Feedback], persona-based bulk assignment, individual assignment picker, gamify toggle, optional AI Identify & Assign), Actions History and Status (list view with Type column + color-coded badges + By Person status view, type filter dropdown), Accounts (territory-level), Deals (territory-level with Deal Coach assessment score column, clickable rows navigate to deal detail), Forecast & Calendar, and AE View. Route: /app/mgr-workspace (backward compat: /app/sell-more still works). Campaign creation supports assigning to multiple people via persona groups or individually, action type classification, and optional gamification.
    - **Territory-based Permissions**: Granular access control based on user personas and assigned territories, impacting data visibility and feature access. Navigation items filtered by persona's `allowedNavItems` array (enforced in AppShell + server-side). Persona types: AVP (full access), Customer Success Director (same as AVP), Customer Success Manager (My Actions + Accounts only, scoped to tagged accounts), Execution User (My Actions + Accounts only, scoped to tagged accounts + SWAT team membership), Account Executive (My Actions + Accounts + AE Workspace, scoped like Execution User with tagged accounts + SWAT team membership). Server-side persona scoping applied to accounts, my-actions, account-dashboard, and SWAT team endpoints.
    - **View As Impersonation**: Admin-only feature for impersonating other users to validate permissions and data scope.
    - **Data Scoping**: API endpoints dynamically filter data based on the user's assigned territory and persona permissions.

## Shared Utilities & Code Organization
- **shared/constants.ts**: Centralized stage helpers (isClosedWon, isChurn, isOpen, isClosed), forecast categories, date parsing (parseCloseDate, excelSerialToDate), fiscal quarter generation (generateFiscalQuarters, generateFiscalQuartersWithDates, getFiscalQuarterRange), and utility functions (formatCurrency, safeFloat, safeInt, safeBool, getOppIarr, oppInQuarterRange). Used by both server and client.
- **server/routeHelpers.ts**: Extracted middleware and helpers from routes.ts: auth middleware (requireAuth, requireAdmin, autoLoginDemoUser), territory scoping (getTerritoryScope, buildTerritoryFilter, applyTerritoryScopeToOpps, getScopedAccountKeys), persona scoping (getUserPersonaInfo, getPersonaScopedAccountKeys), billing segment helpers, upload header mapping (UPLOAD_HEADER_MAP with normalizeHeader/alphanumOnly), and password hashing.
- Date parsing handles M/D/YYYY, ISO (YYYY-MM-DD), and Excel serial number formats.

## External Dependencies
- **PostgreSQL**: Primary database.
- **OpenAI**: Used for AI-powered NLP theme summarization (gpt-5.1) and voice executive summaries (gpt-audio, nova voice) and agent actions (gpt-4o-mini).
- **Clari API**: Integrated for bulk data ingestion of opportunities, billing segments, opportunity splits, line items, and services budgets.
- **Salesforce**: Data upload capabilities include field mappings compatible with Salesforce fields.