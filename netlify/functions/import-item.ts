/**
 * =============================================================================
 * NETLIFY FUNCTION: IMPORT-ITEM
 * =============================================================================
 * 
 * Backend proxy for creating a single content item from CSV row data.
 * 
 * =============================================================================
 * WHY A BACKEND PROXY?
 * =============================================================================
 * 
 * The Kontent.ai Management API requires an API key with write permissions.
 * This key MUST NEVER be exposed to the browser.
 * 
 * SECURITY FLOW:
 * ┌─────────────────────┐     POST (row data)    ┌─────────────────────┐
 * │   BROWSER           │ ─────────────────────► │   NETLIFY FUNCTION  │
 * │   (React App)       │   (no API key!)        │   (this file)       │
 * └─────────────────────┘                        └──────────┬──────────┘
 *                                                           │
 *                                                           │ Management API
 *                                                           │ (with API key)
 *                                                           ▼
 *                                                ┌─────────────────────┐
 *                                                │   KONTENT.AI        │
 *                                                │   Management API    │
 *                                                └─────────────────────┘
 * 
 * =============================================================================
 * CONTENT CREATION FLOW
 * =============================================================================
 * 
 * For each row, this function:
 * 1. Validates the content_type
 * 2. Routes to the appropriate handler function
 * 3. Creates a content item (addContentItem)
 * 4. Upserts the language variant with element values
 * 5. Returns success/failure to the frontend
 * 
 * =============================================================================
 * MANAGEMENT SDK CONCEPTS
 * =============================================================================
 * 
 * Content Item: The container (has name, codename, type)
 * Language Variant: The actual content in a specific language
 * Elements: Individual fields (text, rich text, date, taxonomy, etc.)
 * 
 * To create content:
 * 1. addContentItem() - Creates the item container
 * 2. upsertLanguageVariant() - Sets element values for a language
 * 
 * =============================================================================
 * RATE LIMITING
 * =============================================================================
 * 
 * Kontent.ai Management API allows ~10 requests per second.
 * The frontend adds delays between calls to stay under this limit.
 * If you hit rate limits, implement retry with exponential backoff.
 * 
 * =============================================================================
 */

import { Handler, HandlerEvent, HandlerContext } from '@netlify/functions';
import { createManagementClient, ManagementClient } from '@kontent-ai/management-sdk';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Structure of a CSV row received from the frontend.
 * Keys are column headers, values are cell values.
 */
interface CsvRow {
  content_type: string;
  [key: string]: string;
}

/**
 * Request body structure from frontend.
 */
interface ImportRequest {
  row: CsvRow;
}

// =============================================================================
// MANAGEMENT CLIENT INITIALIZATION
// =============================================================================

/**
 * Create and return a Management SDK client.
 * 
 * SECURITY: API key comes from environment variable.
 * - Set in Netlify dashboard (Site settings → Environment variables)
 * - Never committed to source code
 * - Only accessible on the server
 * 
 * @throws Error if environment variables are missing
 */
const getManagementClient = (): ManagementClient => {
  const environmentId = process.env.KONTENT_ENVIRONMENT_ID;
  const apiKey = process.env.KONTENT_MANAGEMENT_API_KEY;

  if (!environmentId || !apiKey) {
    throw new Error('Missing KONTENT_ENVIRONMENT_ID or KONTENT_MANAGEMENT_API_KEY');
  }

  return createManagementClient({ environmentId, apiKey });
};

// =============================================================================
// CONTENT TYPE HANDLERS
// =============================================================================

/**
 * Create a Citation content item from CSV row.
 * 
 * ELEMENT MAPPING:
 * CSV column → Kontent.ai element
 * - title → title (text)
 * - citation_code → citation_code (text)
 * - effective_date → effective_date (date_time)
 * - description → description (rich_text)
 * - jurisdiction → jurisdiction (taxonomy)
 * - tags → tags (text)
 * 
 * @param client - Management SDK client
 * @param row - CSV row data
 * @param language - Language codename
 * @returns Created item info
 */
async function createCitation(
  client: ManagementClient,
  row: CsvRow,
  language: string
): Promise<{ itemId: string; codename: string }> {
  // Generate item name (required, appears in content inventory)
  const name = row.title || row.name || `Citation ${Date.now()}`;
  
  // =========================================================================
  // STEP 1: Create content item (container)
  // =========================================================================
  const item = await client
    .addContentItem()
    .withData({
      name: name.substring(0, 100), // Max 100 chars
      type: { codename: 'citation' },
    })
    .toPromise();

  // =========================================================================
  // STEP 2: Upsert language variant (actual content)
  // =========================================================================
  // Only add elements that have values in the CSV.
  // Empty values are skipped to avoid overwriting defaults.
  // =========================================================================
  await client
    .upsertLanguageVariant()
    .byItemId(item.data.id)
    .byLanguageCodename(language)
    .withData((builder) => {
      const elements = [];
      
      if (row.citation_code) {
        elements.push(builder.textElement({
          element: { codename: 'citation_code' },
          value: row.citation_code,
        }));
      }
      
      if (row.title) {
        elements.push(builder.textElement({
          element: { codename: 'title' },
          value: row.title,
        }));
      }
      
      if (row.effective_date) {
        elements.push(builder.dateTimeElement({
          element: { codename: 'effective_date' },
          value: formatDate(row.effective_date),
        }));
      }
      
      // Rich text: wrap in paragraph tags
      if (row.description) {
        elements.push(builder.richTextElement({
          element: { codename: 'description' },
          value: `<p>${escapeHtml(row.description)}</p>`,
        }));
      }
      
      // Taxonomy: value is array of term references
      if (row.jurisdiction) {
        elements.push(builder.taxonomyElement({
          element: { codename: 'jurisdiction' },
          value: [{ codename: row.jurisdiction.toLowerCase() }],
        }));
      }
      
      if (row.tags) {
        elements.push(builder.textElement({
          element: { codename: 'tags' },
          value: row.tags,
        }));
      }
      
      return { elements };
    })
    .toPromise();

  return { itemId: item.data.id, codename: item.data.codename };
}

/**
 * Create a Regulatory Change Notice from CSV row.
 * 
 * NOTE: In this simplified version, we don't create linked items.
 * For production, you might want to create linked citations automatically.
 */
async function createRegulatoryChangeNotice(
  client: ManagementClient,
  row: CsvRow,
  language: string
): Promise<{ itemId: string; codename: string }> {
  const name = row.title || row.name || `Notice ${Date.now()}`;
  
  const item = await client
    .addContentItem()
    .withData({
      name: name.substring(0, 100),
      type: { codename: 'regulatory_change_notice' },
    })
    .toPromise();

  await client
    .upsertLanguageVariant()
    .byItemId(item.data.id)
    .byLanguageCodename(language)
    .withData((builder) => {
      const elements = [];
      
      if (row.title) {
        elements.push(builder.textElement({
          element: { codename: 'title' },
          value: row.title,
        }));
      }
      
      if (row.summary) {
        elements.push(builder.richTextElement({
          element: { codename: 'summary' },
          value: `<p>${escapeHtml(row.summary)}</p>`,
        }));
      }
      
      if (row.executive_summary) {
        elements.push(builder.textElement({
          element: { codename: 'executive_summary' },
          value: row.executive_summary.substring(0, 200),
        }));
      }
      
      if (row.effective_date || row.effective_date_time) {
        elements.push(builder.dateTimeElement({
          element: { codename: 'effective_date_time' },
          value: formatDate(row.effective_date || row.effective_date_time),
        }));
      }
      
      // Taxonomy elements for impact/urgency
      if (row.impact_level) {
        elements.push(builder.taxonomyElement({
          element: { codename: 'impact___urgency__taxonomy___impact_level' },
          value: [{ codename: row.impact_level.toLowerCase() }],
        }));
      }
      
      if (row.urgency_level) {
        elements.push(builder.taxonomyElement({
          element: { codename: 'impact___urgency__taxonomy___urgency_level' },
          value: [{ codename: row.urgency_level.toLowerCase() }],
        }));
      }
      
      return { elements };
    })
    .toPromise();

  return { itemId: item.data.id, codename: item.data.codename };
}

/**
 * Create an Action Plan from CSV row.
 */
async function createActionPlan(
  client: ManagementClient,
  row: CsvRow,
  language: string
): Promise<{ itemId: string; codename: string }> {
  const name = row.action_title || row.title || row.name || `Action Plan ${Date.now()}`;
  
  const item = await client
    .addContentItem()
    .withData({
      name: name.substring(0, 100),
      type: { codename: 'action_plan' },
    })
    .toPromise();

  await client
    .upsertLanguageVariant()
    .byItemId(item.data.id)
    .byLanguageCodename(language)
    .withData((builder) => {
      const elements = [];
      
      if (row.action_title || row.title) {
        elements.push(builder.textElement({
          element: { codename: 'action_title' },
          value: row.action_title || row.title,
        }));
      }
      
      if (row.description) {
        elements.push(builder.richTextElement({
          element: { codename: 'description' },
          value: `<p>${escapeHtml(row.description)}</p>`,
        }));
      }
      
      if (row.due_date) {
        elements.push(builder.dateTimeElement({
          element: { codename: 'due_date' },
          value: formatDate(row.due_date),
        }));
      }
      
      // Multiple choice elements (similar to taxonomy but predefined options)
      if (row.impact) {
        elements.push(builder.multipleChoiceElement({
          element: { codename: 'impact___urgency__multiple_choice___impact' },
          value: [{ codename: row.impact.toLowerCase() }],
        }));
      }
      
      if (row.urgency) {
        elements.push(builder.multipleChoiceElement({
          element: { codename: 'impact___urgency__multiple_choice___untitled_multiple_choice' },
          value: [{ codename: row.urgency.toLowerCase() }],
        }));
      }
      
      return { elements };
    })
    .toPromise();

  return { itemId: item.data.id, codename: item.data.codename };
}

/**
 * Create a Policy from CSV row.
 */
async function createPolicy(
  client: ManagementClient,
  row: CsvRow,
  language: string
): Promise<{ itemId: string; codename: string }> {
  const name = row.policy_name || row.title || row.name || `Policy ${Date.now()}`;
  
  const item = await client
    .addContentItem()
    .withData({
      name: name.substring(0, 100),
      type: { codename: 'policy' },
    })
    .toPromise();

  await client
    .upsertLanguageVariant()
    .byItemId(item.data.id)
    .byLanguageCodename(language)
    .withData((builder) => {
      const elements = [];
      
      if (row.policy_name) {
        elements.push(builder.textElement({
          element: { codename: 'policy_name' },
          value: row.policy_name,
        }));
      }
      
      if (row.policy_number) {
        elements.push(builder.textElement({
          element: { codename: 'policy_number' },
          value: row.policy_number,
        }));
      }
      
      // Number element: parse string to number
      if (row.version) {
        const version = parseFloat(row.version);
        if (!isNaN(version)) {
          elements.push(builder.numberElement({
            element: { codename: 'version' },
            value: version,
          }));
        }
      }
      
      return { elements };
    })
    .toPromise();

  return { itemId: item.data.id, codename: item.data.codename };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Format a date string to ISO format for the Management API.
 * 
 * Handles various input formats:
 * - ISO: "2026-01-15"
 * - US: "01/15/2026"
 * - Various date strings
 * 
 * @param dateStr - Date string from CSV
 * @returns ISO date string or current date if parsing fails
 */
function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) {
      // Invalid date - return current date as fallback
      return new Date().toISOString();
    }
    return date.toISOString();
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Escape HTML special characters for rich text elements.
 * 
 * IMPORTANT: Rich text elements expect HTML content.
 * User-provided text must be escaped to prevent XSS
 * and ensure proper rendering.
 * 
 * @param text - Raw text from CSV
 * @returns HTML-escaped text
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// =============================================================================
// MAIN HANDLER
// =============================================================================

/**
 * Netlify Function handler.
 * 
 * ENDPOINT: POST /.netlify/functions/import-item
 * 
 * REQUEST BODY:
 * {
 *   "row": {
 *     "content_type": "citation",
 *     "title": "My Title",
 *     ...other columns
 *   }
 * }
 * 
 * RESPONSE (success):
 * {
 *   "success": true,
 *   "itemId": "abc123",
 *   "itemCodename": "my_title",
 *   "contentType": "citation"
 * }
 * 
 * RESPONSE (failure):
 * {
 *   "success": false,
 *   "error": "Error message"
 * }
 */
const handler: Handler = async (event: HandlerEvent, _context: HandlerContext) => {
  // CORS headers for cross-origin requests
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  // Handle CORS preflight request
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  // Only accept POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, error: 'Method not allowed' }),
    };
  }

  try {
    // Parse request body
    const body: ImportRequest = JSON.parse(event.body || '{}');
    const { row } = body;

    // Validate required fields
    if (!row || !row.content_type) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, error: 'Missing row or content_type' }),
      };
    }

    // Initialize Management SDK client
    const client = getManagementClient();
    const language = process.env.KONTENT_DEFAULT_LANGUAGE || 'default';

    let result: { itemId: string; codename: string };

    // =========================================================================
    // ROUTE TO CONTENT TYPE HANDLER
    // =========================================================================
    // Each content type has its own handler function that knows
    // how to map CSV columns to element values.
    // =========================================================================
    switch (row.content_type) {
      case 'citation':
        result = await createCitation(client, row, language);
        break;

      case 'regulatory_change_notice':
        result = await createRegulatoryChangeNotice(client, row, language);
        break;

      case 'action_plan':
        result = await createActionPlan(client, row, language);
        break;

      case 'policy':
        result = await createPolicy(client, row, language);
        break;

      default:
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({
            success: false,
            error: `Unsupported content type: ${row.content_type}`,
          }),
        };
    }

    console.log(`Created ${row.content_type}: ${result.itemId}`);

    // Return success response
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        itemId: result.itemId,
        itemCodename: result.codename,
        contentType: row.content_type,
      }),
    };

  } catch (error: unknown) {
    // =========================================================================
    // ERROR HANDLING
    // =========================================================================
    // Log full error for debugging, but return user-friendly message.
    // Don't expose internal details in production.
    // =========================================================================
    console.error('Error importing item:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: errorMessage.includes('does not exist') 
          ? 'Content type or element not found in project'
          : 'Failed to create content item',
      }),
    };
  }
};

export { handler };
