# Kontent.ai CSV Bulk Import Custom App

A Kontent.ai Custom App for bulk importing content from CSV files.

## Features

- **Drag & Drop Upload** - Easy file upload with drag and drop support
- **Multi-Type Import** - Import different content types in a single CSV
- **Validation** - Preview and validate data before import
- **Progress Tracking** - Real-time import progress
- **Results Summary** - Clear success/failure reporting

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    BROWSER (Custom App)                      │
│  1. Upload CSV file                                          │
│  2. Parse and validate (client-side)                         │
│  3. Show summary and confirm                                 │
│  4. Import row by row                                        │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ POST /api/import-item
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   NETLIFY FUNCTION                           │
│  - Receives single row                                       │
│  - Creates content item via Management API                   │
│  - Returns success/failure                                   │
└─────────────────────────────────────────────────────────────┘
```

## CSV Format

Your CSV must include:

1. **Header row** - First row contains column names
2. **`content_type` column** - Required, specifies content type codename

### Supported Content Types

| Codename | Description |
|----------|-------------|
| `citation` | Citation reference |
| `regulatory_change_notice` | Regulatory change notice |
| `action_plan` | Action plan |
| `policy` | Policy document |

### Example CSV

```csv
content_type,title,summary,effective_date,impact_level
citation,Rule 123,Summary of the rule,2026-01-15,
regulatory_change_notice,New Regulation,Important regulatory change,2026-02-01,high
action_plan,Compliance Review,Review all policies,2026-03-01,medium
policy,Data Privacy Policy,,,
```

### Column Names

Column names should match element codenames:

| Content Type | Supported Columns |
|--------------|-------------------|
| citation | `title`, `citation_code`, `effective_date`, `description`, `jurisdiction`, `tags` |
| regulatory_change_notice | `title`, `summary`, `executive_summary`, `effective_date`, `impact_level`, `urgency_level` |
| action_plan | `action_title` or `title`, `description`, `due_date`, `impact`, `urgency` |
| policy | `policy_name`, `policy_number`, `version` |

## Setup

### Prerequisites

- Node.js 18+
- Kontent.ai project with Management API key
- Netlify CLI (optional, for local dev)

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env` file:

```env
KONTENT_ENVIRONMENT_ID=your-environment-id
KONTENT_MANAGEMENT_API_KEY=your-management-api-key
KONTENT_DEFAULT_LANGUAGE=default
```

### Run Locally

**Frontend only:**
```bash
npm run dev
```

**With Netlify Functions:**
```bash
npm run dev:functions
```

### Deploy

1. Push to GitHub
2. Connect to Netlify
3. Set environment variables in Netlify dashboard
4. Deploy

### Configure in Kontent.ai

1. Go to **Environment settings** → **Custom apps**
2. Create new custom app
3. Set URL to your Netlify deployment
4. Choose "Full screen" display mode

## Project Structure

```
csv-import-app/
├── netlify/functions/
│   └── import-item.ts      # Backend API for creating items
├── src/
│   ├── components/
│   │   ├── FileUploader.tsx
│   │   ├── ImportConfirmation.tsx
│   │   ├── ImportProgress.tsx
│   │   └── ImportResults.tsx
│   ├── context/
│   │   └── AppContext.tsx   # Custom App SDK
│   ├── utils/
│   │   └── csvParser.ts     # CSV parsing logic
│   ├── types/
│   │   └── import.ts        # TypeScript types
│   ├── App.tsx
│   └── main.tsx
├── package.json
└── netlify.toml
```

## Customization

### Adding Content Types

1. Add type definition to `src/types/import.ts`
2. Add handler function in `netlify/functions/import-item.ts`
3. Update switch statement in handler

### Modifying Element Mappings

Edit the creation functions in `import-item.ts` to match your project's content type elements.

## License

MIT
