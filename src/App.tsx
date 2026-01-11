/**
 * =============================================================================
 * MAIN APPLICATION COMPONENT - CSV BULK IMPORT
 * =============================================================================
 * 
 * This is the main component managing the CSV import wizard flow.
 * 
 * USER WORKFLOW (3-Step Wizard):
 * ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
 * │  1. UPLOAD  │───►│  2. CONFIRM │───►│  3. RESULTS │
 * │  CSV File   │    │  Summary    │    │  Success/   │
 * │             │    │             │    │  Errors     │
 * └─────────────┘    └─────────────┘    └─────────────┘
 * 
 * ARCHITECTURE PATTERN:
 * ┌─────────────────────────────────────────────────────────────┐
 * │  BROWSER (This React App)                                   │
 * │  - User uploads CSV file                                    │
 * │  - CSV parsed client-side (no external library)             │
 * │  - Validation and preview                                   │
 * │  - Sequential API calls to backend (one per row)            │
 * └─────────────────────────────────────────────────────────────┘
 *                              │
 *                              │ POST per row (no API keys in browser!)
 *                              ▼
 * ┌─────────────────────────────────────────────────────────────┐
 * │  BACKEND PROXY (Netlify Function)                           │
 * │  - Receives single row data                                 │
 * │  - Creates content item via Management API                  │
 * │  - API key stored in environment variable (SECURE)          │
 * │  - Returns success/error for each row                       │
 * └─────────────────────────────────────────────────────────────┘
 * 
 * WHY SEQUENTIAL IMPORTS:
 * - Kontent.ai Management API has rate limits (~10 req/sec)
 * - Sequential with delays prevents rate limit errors
 * - Easier to track progress and handle failures
 * - Can show real-time feedback to user
 * 
 * ALTERNATIVE: Batch endpoint (not implemented in this POC)
 * - Send all rows in one request
 * - Backend handles batching and rate limiting
 * - More complex but faster for large imports
 * =============================================================================
 */

import React, { useState } from 'react';
import { useAppContext } from './context/AppContext';
import { FileUploader } from './components/FileUploader';
import { ImportConfirmation } from './components/ImportConfirmation';
import { ImportProgress } from './components/ImportProgress';
import { ImportResults } from './components/ImportResults';
import { 
  ParsedCsv, 
  CsvValidation, 
  ImportStep, 
  BulkImportResponse,
  ImportRowResult,
  isSupportedContentType,
} from './types/import';

export const App: React.FC = () => {
  // ===========================================================================
  // KONTENT.AI CONTEXT
  // ===========================================================================
  const { context, isLoading, isInsideKontent } = useAppContext();
  
  // ===========================================================================
  // WIZARD STATE
  // ===========================================================================
  // The import process is a multi-step wizard. This state tracks which step
  // the user is currently on.
  // ===========================================================================
  const [step, setStep] = useState<ImportStep>('upload');
  
  // ===========================================================================
  // DATA STATE
  // ===========================================================================
  // These states hold the data as it flows through the wizard:
  // 1. parsedCsv - The parsed CSV file (headers + rows)
  // 2. validation - Validation results (errors, warnings)
  // 3. importResults - Final results after import completes
  // ===========================================================================
  const [parsedCsv, setParsedCsv] = useState<ParsedCsv | null>(null);
  const [validation, setValidation] = useState<CsvValidation | null>(null);
  const [importResults, setImportResults] = useState<BulkImportResponse | null>(null);
  
  // Progress tracking for the import step
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0, currentItem: '' });

  // ===========================================================================
  // EVENT HANDLERS
  // ===========================================================================

  /**
   * Called when FileUploader successfully parses a CSV file.
   * Moves wizard to the confirmation step.
   */
  const handleFileProcessed = (parsed: ParsedCsv, valid: CsvValidation) => {
    setParsedCsv(parsed);
    setValidation(valid);
    setStep('confirm');
  };

  /**
   * Called when user confirms the import.
   * Processes rows one by one, calling the backend for each.
   * 
   * IMPORT FLOW:
   * 1. Filter to only valid rows (have supported content_type)
   * 2. Loop through rows sequentially
   * 3. For each row:
   *    a. Update progress UI
   *    b. POST to backend function
   *    c. Record success/failure
   *    d. Add small delay (rate limiting)
   * 4. Show final results
   */
  const handleConfirmImport = async () => {
    if (!parsedCsv || !validation) return;

    setStep('importing');
    
    // Filter to only rows with valid content types
    const validRows = parsedCsv.rows.filter(row => 
      row.content_type && isSupportedContentType(row.content_type)
    );
    
    setImportProgress({ current: 0, total: validRows.length, currentItem: '' });

    const results: ImportRowResult[] = [];
    let successCount = 0;
    let failureCount = 0;

    // =========================================================================
    // SEQUENTIAL PROCESSING
    // =========================================================================
    // Process rows one at a time. This is simpler and avoids rate limiting.
    // For production with large imports, consider batch processing.
    // =========================================================================
    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      const itemName = row.title || row.action_title || row.policy_name || `Item ${i + 1}`;
      
      // Update progress UI
      setImportProgress({
        current: i + 1,
        total: validRows.length,
        currentItem: itemName,
      });

      try {
        // =====================================================================
        // BACKEND API CALL
        // =====================================================================
        // Each row is sent to the backend function which:
        // 1. Validates the content type
        // 2. Creates a content item via Management API
        // 3. Upserts the language variant with element values
        // 4. Returns success/failure
        // =====================================================================
        const response = await fetch('/.netlify/functions/import-item', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ row }),
        });

        const data = await response.json();

        if (data.success) {
          successCount++;
          results.push({
            rowIndex: i + 1,
            success: true,
            contentType: row.content_type,
            itemId: data.itemId,
            itemCodename: data.itemCodename,
          });
        } else {
          failureCount++;
          results.push({
            rowIndex: i + 1,
            success: false,
            contentType: row.content_type,
            error: data.error || 'Unknown error',
          });
        }
      } catch (err) {
        // Network error or exception
        failureCount++;
        results.push({
          rowIndex: i + 1,
          success: false,
          contentType: row.content_type,
          error: 'Network error',
        });
      }

      // =====================================================================
      // RATE LIMITING DELAY
      // =====================================================================
      // Add a small delay between requests to avoid hitting API rate limits.
      // Kontent.ai Management API allows ~10 requests per second.
      // 200ms delay = ~5 requests/second (safe margin)
      // =====================================================================
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    // Set final results and move to results step
    setImportResults({
      success: failureCount === 0,
      totalProcessed: validRows.length,
      successCount,
      failureCount,
      results,
    });
    
    setStep('results');
  };

  /**
   * Reset the wizard to start a new import.
   */
  const handleReset = () => {
    setStep('upload');
    setParsedCsv(null);
    setValidation(null);
    setImportResults(null);
    setImportProgress({ current: 0, total: 0, currentItem: '' });
  };

  // ===========================================================================
  // LOADING STATE
  // ===========================================================================
  if (isLoading) {
    return (
      <div className="app-container">
        <div className="loading">
          <div className="loading-spinner"></div>
          Initializing...
        </div>
      </div>
    );
  }

  // ===========================================================================
  // MAIN RENDER
  // ===========================================================================
  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <h1>📥 CSV Bulk Import</h1>
        <p>Upload a CSV file to create multiple content items in Kontent.ai</p>
      </header>

      {/* ===================================================================
          CONTEXT INFO PANEL
          Shows Custom App SDK connection status for demo/debugging
          =================================================================== */}
      <div className="context-info">
        <h4>🔌 Custom App Context</h4>
        {isInsideKontent ? (
          <div>
            <span>Environment: <code>{context?.environmentId}</code></span>
            {' • '}
            <span>User: <code>{context?.userEmail}</code></span>
            {' • '}
            <span>Status: <code style={{ color: 'green' }}>Connected</code></span>
          </div>
        ) : (
          <div>
            <span>Status: <code style={{ color: '#ffc107' }}>Development Mode</code></span>
            {' • '}
            <span>Using backend environment variables</span>
          </div>
        )}
      </div>

      {/* ===================================================================
          WIZARD STEPS - Conditional Rendering
          Only one step component is rendered at a time based on current step
          =================================================================== */}
      
      {/* Step 1: Upload CSV file */}
      {step === 'upload' && (
        <FileUploader onFileProcessed={handleFileProcessed} />
      )}

      {/* Step 2: Confirm import (preview & validate) */}
      {step === 'confirm' && parsedCsv && validation && (
        <ImportConfirmation
          parsed={parsedCsv}
          validation={validation}
          onConfirm={handleConfirmImport}
          onCancel={handleReset}
        />
      )}

      {/* Step 3a: Import in progress */}
      {step === 'importing' && (
        <ImportProgress
          current={importProgress.current}
          total={importProgress.total}
          currentItem={importProgress.currentItem}
        />
      )}

      {/* Step 3b: Import complete - show results */}
      {step === 'results' && importResults && (
        <ImportResults
          results={importResults}
          onReset={handleReset}
        />
      )}
    </div>
  );
};
