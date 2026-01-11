/**
 * =============================================================================
 * CSV PARSER UTILITY
 * =============================================================================
 * 
 * Client-side CSV parsing without external dependencies.
 * 
 * WHY NO EXTERNAL LIBRARY (for this POC):
 * - Reduces bundle size
 * - Simpler dependency management
 * - Sufficient for basic CSV files
 * - Easy to understand and explain
 * 
 * WHEN TO USE AN EXTERNAL LIBRARY (production):
 * - Complex CSVs with escaped characters
 * - Streaming large files
 * - Multiple encoding support
 * - Excel-specific formats
 * 
 * RECOMMENDED LIBRARIES:
 * - Papa Parse: Most popular, feature-rich, handles edge cases
 * - csv-parse: Node.js standard, robust
 * - d3-dsv: Minimal, from D3 team
 * 
 * WHAT THIS PARSER HANDLES:
 * ✅ Comma-separated values
 * ✅ Quoted values with commas: "hello, world"
 * ✅ Escaped quotes: "say ""hello"""
 * ✅ Different line endings (CRLF, LF, CR)
 * ✅ Header row extraction
 * 
 * LIMITATIONS:
 * ❌ Only comma delimiter (not semicolon/tab)
 * ❌ Assumes UTF-8 encoding
 * ❌ No streaming (loads entire file in memory)
 * ❌ Newlines inside quoted values not fully supported
 * =============================================================================
 */

import { ParsedCsv, CsvRow, CsvValidation, RowValidation, isSupportedContentType } from '../types/import';

/**
 * Parse a CSV string into structured data.
 * 
 * PARSING STEPS:
 * 1. Normalize line endings (convert all to \n)
 * 2. Split into lines, filter empty
 * 3. Extract headers from first row
 * 4. Parse each data row
 * 5. Create objects with header keys
 * 
 * @param csvText - Raw CSV file content as string
 * @returns ParsedCsv object with headers and rows
 * 
 * @example
 * const csv = `name,type
 * Item 1,citation
 * Item 2,policy`;
 * 
 * const parsed = parseCSV(csv);
 * // parsed.headers = ['name', 'type']
 * // parsed.rows = [
 * //   { name: 'Item 1', type: 'citation', content_type: '' },
 * //   { name: 'Item 2', type: 'policy', content_type: '' }
 * // ]
 */
export function parseCSV(csvText: string): ParsedCsv {
  // =========================================================================
  // NORMALIZE LINE ENDINGS
  // =========================================================================
  // Different systems use different line endings:
  // - Windows: \r\n (CRLF)
  // - Unix/Mac: \n (LF)
  // - Old Mac: \r (CR)
  // Normalize all to \n for consistent processing.
  // =========================================================================
  const normalizedText = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  
  // Split into lines and remove empty lines
  const lines = normalizedText.split('\n').filter(line => line.trim() !== '');
  
  if (lines.length === 0) {
    return { headers: [], rows: [], rowCount: 0 };
  }
  
  // =========================================================================
  // PARSE HEADERS (First Row)
  // =========================================================================
  // Headers become the keys for row objects.
  // Normalized to lowercase with underscores for consistency.
  // =========================================================================
  const headers = parseCsvLine(lines[0]);
  
  // =========================================================================
  // PARSE DATA ROWS
  // =========================================================================
  const rows: CsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    
    // Create row object with normalized header keys
    const row: CsvRow = { content_type: '' };
    headers.forEach((header, index) => {
      // Normalize header: lowercase, trim, replace spaces with underscores
      const normalizedHeader = header.toLowerCase().trim().replace(/\s+/g, '_');
      row[normalizedHeader] = values[index]?.trim() || '';
    });
    
    rows.push(row);
  }
  
  return {
    headers: headers.map(h => h.toLowerCase().trim().replace(/\s+/g, '_')),
    rows,
    rowCount: rows.length,
  };
}

/**
 * Parse a single CSV line into an array of values.
 * 
 * HANDLES:
 * - Simple values: a,b,c
 * - Quoted values: "hello, world","test"
 * - Escaped quotes: "say ""hello"""
 * 
 * ALGORITHM:
 * 1. Iterate character by character
 * 2. Track whether we're inside quotes
 * 3. Comma outside quotes = field separator
 * 4. Two quotes inside quotes = escaped quote
 * 
 * @param line - Single line from CSV file
 * @returns Array of field values
 * 
 * @example
 * parseCsvLine('a,"b,c",d') → ['a', 'b,c', 'd']
 * parseCsvLine('"say ""hi"""') → ['say "hi"']
 */
function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (inQuotes) {
      // Inside quoted value
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote ("") → add single quote
          current += '"';
          i++; // Skip next quote
        } else {
          // End of quoted value
          inQuotes = false;
        }
      } else {
        // Regular character inside quotes
        current += char;
      }
    } else {
      // Outside quoted value
      if (char === '"') {
        // Start of quoted value
        inQuotes = true;
      } else if (char === ',') {
        // Field separator - save current value, start new
        values.push(current);
        current = '';
      } else {
        // Regular character
        current += char;
      }
    }
  }
  
  // Don't forget the last value
  values.push(current);
  
  return values;
}

/**
 * Validate parsed CSV data for import.
 * 
 * VALIDATION RULES:
 * 1. Must have content_type column
 * 2. Each row must have a content_type value
 * 3. Content type must be supported
 * 4. Row must have at least one data column
 * 
 * WARNINGS (don't prevent import):
 * - Unknown columns (will be ignored during import)
 * 
 * @param parsed - Parsed CSV data from parseCSV()
 * @returns CsvValidation object with results
 */
export function validateCSV(parsed: ParsedCsv): CsvValidation {
  const errors: RowValidation[] = [];
  const warnings: string[] = [];
  
  // =========================================================================
  // CHECK FOR CONTENT_TYPE COLUMN
  // =========================================================================
  // This column is required - it determines which content type to create.
  // =========================================================================
  if (!parsed.headers.includes('content_type')) {
    return {
      isValid: false,
      totalRows: parsed.rowCount,
      validRows: 0,
      invalidRows: parsed.rowCount,
      errors: [],
      warnings: ['Missing required column: content_type'],
    };
  }
  
  // =========================================================================
  // VALIDATE EACH ROW
  // =========================================================================
  let validRows = 0;
  let invalidRows = 0;
  
  parsed.rows.forEach((row, index) => {
    const rowErrors: string[] = [];
    
    // Check content_type value
    if (!row.content_type) {
      rowErrors.push('Missing content_type value');
    } else if (!isSupportedContentType(row.content_type)) {
      rowErrors.push(`Unsupported content_type: "${row.content_type}"`);
    }
    
    // Check for at least one data column
    const dataColumns = Object.entries(row).filter(
      ([key, value]) => key !== 'content_type' && value.trim() !== ''
    );
    if (dataColumns.length === 0) {
      rowErrors.push('Row has no data columns');
    }
    
    if (rowErrors.length > 0) {
      invalidRows++;
      errors.push({
        rowIndex: index + 1, // 1-based for user display
        isValid: false,
        errors: rowErrors,
      });
    } else {
      validRows++;
    }
  });
  
  // =========================================================================
  // CHECK FOR UNKNOWN COLUMNS
  // =========================================================================
  // Unknown columns won't cause errors but will be ignored during import.
  // Warn user so they can verify column names are correct.
  // =========================================================================
  const knownColumns = new Set([
    'content_type', 'name', 'title', 'summary', 'description', 
    'citation_code', 'effective_date', 'effective_date_time', 'jurisdiction', 'tags',
    'executive_summary', 'impact_level', 'urgency_level', 'action_title', 'due_date',
    'impact', 'urgency', 'policy_name', 'policy_number', 'version'
  ]);
  
  parsed.headers.forEach(header => {
    if (!knownColumns.has(header)) {
      warnings.push(`Unknown column "${header}" will be ignored`);
    }
  });
  
  return {
    isValid: invalidRows === 0,
    totalRows: parsed.rowCount,
    validRows,
    invalidRows,
    errors,
    warnings,
  };
}

/**
 * Read a File object as text using FileReader API.
 * 
 * WHY PROMISE WRAPPER:
 * FileReader uses callbacks, but async/await is cleaner.
 * This wraps FileReader in a Promise for modern syntax.
 * 
 * @param file - File object from input or drag/drop
 * @returns Promise resolving to file content as string
 * 
 * @example
 * const content = await readFileAsText(file);
 */
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
