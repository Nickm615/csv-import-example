/**
 * =============================================================================
 * IMPORT RESULTS COMPONENT
 * =============================================================================
 * 
 * Shows final results after bulk import completes.
 * 
 * FEATURES:
 * - Success/failure statistics
 * - Success rate percentage
 * - Scrollable list of all results
 * - Success message for completed imports
 * - "Import Another File" button to restart
 * 
 * REACT PATTERNS DEMONSTRATED:
 * - Presentational component
 * - Computed values (success rate)
 * - Conditional styling based on results
 * - List rendering with success/error states
 * 
 * RESULT STATES:
 * - All succeeded: Green header, celebration message
 * - Some failed: Yellow header, shows errors in list
 * - All failed: Red header, only errors in list
 * =============================================================================
 */

import React from 'react';
import { BulkImportResponse } from '../types/import';

/**
 * Props interface for ImportResults component.
 */
interface ImportResultsProps {
  /** Complete import results from backend */
  results: BulkImportResponse;
  
  /** Called when user wants to start a new import */
  onReset: () => void;
}

export const ImportResults: React.FC<ImportResultsProps> = ({
  results,
  onReset,
}) => {
  // Calculate success rate percentage
  const successRate = results.totalProcessed > 0 
    ? Math.round((results.successCount / results.totalProcessed) * 100) 
    : 0;

  return (
    <div className="card">
      {/* ===================================================================
          HEADER
          =================================================================== 
          Shows success or partial success message based on failure count.
          =================================================================== */}
      <h2 style={{ marginBottom: '16px', textAlign: 'center' }}>
        {results.failureCount === 0 ? '✅ Import Complete!' : '⚠️ Import Complete with Errors'}
      </h2>

      {/* ===================================================================
          STATS GRID
          =================================================================== 
          Final statistics: processed, succeeded, failed.
          Color-coded for quick visual feedback.
          =================================================================== */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{results.totalProcessed}</div>
          <div className="stat-label">Processed</div>
        </div>
        <div className="stat-card success">
          <div className="stat-value">{results.successCount}</div>
          <div className="stat-label">Succeeded</div>
        </div>
        <div className="stat-card error">
          <div className="stat-value">{results.failureCount}</div>
          <div className="stat-label">Failed</div>
        </div>
      </div>

      {/* ===================================================================
          SUCCESS RATE
          =================================================================== 
          Percentage display. Green if 100%, muted color otherwise.
          =================================================================== */}
      <p style={{ 
        textAlign: 'center', 
        marginTop: '16px', 
        fontSize: '14px',
        color: successRate === 100 ? 'var(--color-success)' : 'var(--color-text-muted)'
      }}>
        Success rate: {successRate}%
      </p>

      {/* ===================================================================
          RESULTS LIST
          =================================================================== 
          Scrollable list showing each imported item.
          
          SUCCESS ITEMS show:
          - ✅ icon
          - Created item codename/ID
          - Content type
          
          FAILED ITEMS show:
          - ❌ icon
          - Row number
          - Error message
          - Content type
          =================================================================== */}
      {results.results.length > 0 && (
        <div className="results-list">
          {results.results.map((result, index) => (
            <div 
              key={index} 
              className={`result-item ${result.success ? 'success' : 'error'}`}
            >
              <span className="result-icon">
                {result.success ? '✅' : '❌'}
              </span>
              <div className="result-details">
                <div>
                  {result.success 
                    ? `Created: ${result.itemCodename || result.itemId}` 
                    : `Row ${result.rowIndex}: ${result.error}`
                  }
                </div>
                <div className="result-type">
                  {result.contentType || 'Unknown type'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===================================================================
          SUCCESS MESSAGE
          =================================================================== 
          Celebratory message when items were created successfully.
          =================================================================== */}
      {results.successCount > 0 && (
        <div className="status-message success" style={{ marginTop: '16px' }}>
          🎉 Successfully created {results.successCount} content item{results.successCount !== 1 ? 's' : ''} in Kontent.ai!
        </div>
      )}

      {/* ===================================================================
          ACTION BUTTONS
          =================================================================== 
          Button to restart the wizard for another import.
          =================================================================== */}
      <div className="button-group">
        <button className="btn btn-primary btn-lg" onClick={onReset}>
          Import Another File
        </button>
      </div>
    </div>
  );
};
