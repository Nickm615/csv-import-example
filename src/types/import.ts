/**
 * =============================================================================
 * TYPE DEFINITIONS FOR CSV IMPORT
 * =============================================================================
 * 
 * TypeScript types for the CSV import workflow.
 * 
 * WHY THESE TYPES EXIST:
 * - Compile-time error checking
 * - IDE autocomplete and IntelliSense
 * - Self-documenting code
 * - Safer refactoring
 * 
 * TYPE CATEGORIES:
 * 1. Content Type Definitions - Supported types and their elements
 * 2. CSV Data Types - Parsed data structures
 * 3. Validation Types - Validation results and errors
 * 4. Import Types - Request/response for API calls
 * 
 * CONTENT TYPE STRATEGY:
 * We define content types here (not fetch from MAPI) because:
 * - Simpler architecture (no additional API call)
 * - Works in development mode without API key
 * - Compile-time type safety
 * - Content model is relatively stable
 * 
 * Update these types when your Kontent.ai project structure changes.
 * =============================================================================
 */

// =============================================================================
// CONTENT TYPE DEFINITIONS
// =============================================================================

/**
 * Supported content type codenames.
 * 
 * These must match the content type codenames in your Kontent.ai project.
 * Add new types here as needed.
 */
export type SupportedContentType = 
  | 'citation'
  | 'regulatory_change_notice'
  | 'action_plan'
  | 'policy';

/**
 * Information about a single content type element.
 * 
 * This is used for:
 * - Validating CSV columns
 * - Mapping CSV data to element values
 * - UI display of expected columns
 */
export interface ContentTypeElement {
  /** Element codename (used in API calls) */
  codename: string;
  
  /** Human-readable element name (for UI) */
  name: string;
  
  /** Element type (text, rich_text, date_time, taxonomy, etc.) */
  type: string;
  
  /** Whether the element is required */
  required: boolean;
}

/**
 * Full definition of a content type with its elements.
 */
export interface ContentTypeDefinition {
  /** Content type codename */
  codename: SupportedContentType;
  
  /** Human-readable name */
  name: string;
  
  /** List of elements in this content type */
  elements: ContentTypeElement[];
}

/**
 * Supported content types with their element definitions.
 * 
 * This serves as the reference for:
 * - CSV column validation
 * - Element mapping in the backend
 * - UI help text
 * 
 * CUSTOMIZATION:
 * Update this array to match your Kontent.ai project's content types.
 * Only include types you want to support for CSV import.
 */
export const SUPPORTED_CONTENT_TYPES: ContentTypeDefinition[] = [
  {
    codename: 'citation',
    name: 'Citation',
    elements: [
      { codename: 'citation_code', name: 'Citation Code', type: 'text', required: false },
      { codename: 'title', name: 'Title', type: 'text', required: true },
      { codename: 'effective_date', name: 'Effective Date', type: 'date_time', required: false },
      { codename: 'description', name: 'Description', type: 'rich_text', required: false },
      { codename: 'jurisdiction', name: 'Jurisdiction', type: 'taxonomy', required: false },
      { codename: 'tags', name: 'Tags', type: 'text', required: false },
    ],
  },
  {
    codename: 'regulatory_change_notice',
    name: 'Regulatory Change Notice',
    elements: [
      { codename: 'title', name: 'Title', type: 'text', required: true },
      { codename: 'summary', name: 'Summary', type: 'rich_text', required: false },
      { codename: 'executive_summary', name: 'Executive Summary', type: 'text', required: false },
      { codename: 'effective_date_time', name: 'Effective Date', type: 'date_time', required: false },
      { codename: 'impact_level', name: 'Impact Level', type: 'taxonomy', required: false },
      { codename: 'urgency_level', name: 'Urgency Level', type: 'taxonomy', required: false },
    ],
  },
  {
    codename: 'action_plan',
    name: 'Action Plan',
    elements: [
      { codename: 'action_title', name: 'Action Title', type: 'text', required: true },
      { codename: 'description', name: 'Description', type: 'rich_text', required: false },
      { codename: 'due_date', name: 'Due Date', type: 'date_time', required: false },
      { codename: 'impact', name: 'Impact', type: 'multiple_choice', required: false },
      { codename: 'urgency', name: 'Urgency', type: 'multiple_choice', required: false },
    ],
  },
  {
    codename: 'policy',
    name: 'Policy',
    elements: [
      { codename: 'policy_name', name: 'Policy Name', type: 'text', required: true },
      { codename: 'policy_number', name: 'Policy Number', type: 'text', required: false },
      { codename: 'version', name: 'Version', type: 'number', required: false },
    ],
  },
];

// =============================================================================
// CSV DATA TYPES
// =============================================================================

/**
 * A single row parsed from the CSV file.
 * 
 * Keys are column headers (normalized to lowercase with underscores).
 * Values are cell values as strings.
 * 
 * content_type is always required and determines which content type to create.
 */
export interface CsvRow {
  /** Required: content type codename for this row */
  content_type: string;
  
  /** Dynamic keys for other columns */
  [key: string]: string;
}

/**
 * Result of parsing a CSV file.
 */
export interface ParsedCsv {
  /** Array of column headers (normalized) */
  headers: string[];
  
  /** Array of data rows */
  rows: CsvRow[];
  
  /** Number of data rows (excluding header) */
  rowCount: number;
}

// =============================================================================
// VALIDATION TYPES
// =============================================================================

/**
 * Validation result for a single row.
 */
export interface RowValidation {
  /** Row number (1-based for display) */
  rowIndex: number;
  
  /** Whether the row passed validation */
  isValid: boolean;
  
  /** List of validation errors for this row */
  errors: string[];
}

/**
 * Overall validation result for the entire CSV.
 */
export interface CsvValidation {
  /** Whether all rows passed validation */
  isValid: boolean;
  
  /** Total number of data rows */
  totalRows: number;
  
  /** Number of rows that passed validation */
  validRows: number;
  
  /** Number of rows that failed validation */
  invalidRows: number;
  
  /** Details for each invalid row */
  errors: RowValidation[];
  
  /** Non-blocking warnings (e.g., unknown columns) */
  warnings: string[];
}

// =============================================================================
// IMPORT TYPES
// =============================================================================

/**
 * Result of importing a single row.
 * Returned by the backend for each row processed.
 */
export interface ImportRowResult {
  /** Row number (1-based) */
  rowIndex: number;
  
  /** Whether creation succeeded */
  success: boolean;
  
  /** Content type that was created */
  contentType?: string;
  
  /** ID of created content item (on success) */
  itemId?: string;
  
  /** Codename of created content item (on success) */
  itemCodename?: string;
  
  /** Error message (on failure) */
  error?: string;
}

/**
 * Request payload for bulk import endpoint.
 * Currently we send one row at a time.
 */
export interface BulkImportRequest {
  rows: CsvRow[];
}

/**
 * Response from bulk import.
 * Summary of all rows processed.
 */
export interface BulkImportResponse {
  /** Overall success (true if no failures) */
  success: boolean;
  
  /** Number of rows processed */
  totalProcessed: number;
  
  /** Number of successful creations */
  successCount: number;
  
  /** Number of failed creations */
  failureCount: number;
  
  /** Results for each row */
  results: ImportRowResult[];
}

/**
 * Current step in the import wizard.
 */
export type ImportStep = 'upload' | 'confirm' | 'importing' | 'results';

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get content type definition by codename.
 * 
 * @param codename - Content type codename to look up
 * @returns ContentTypeDefinition or undefined if not found
 */
export function getContentTypeDefinition(codename: string): ContentTypeDefinition | undefined {
  return SUPPORTED_CONTENT_TYPES.find(ct => ct.codename === codename);
}

/**
 * Check if a content type codename is supported.
 * 
 * TYPE GUARD:
 * This function acts as a TypeScript type guard.
 * After checking with this, TypeScript knows the string is SupportedContentType.
 * 
 * @param codename - String to check
 * @returns True if codename is a supported content type
 */
export function isSupportedContentType(codename: string): codename is SupportedContentType {
  return SUPPORTED_CONTENT_TYPES.some(ct => ct.codename === codename);
}
