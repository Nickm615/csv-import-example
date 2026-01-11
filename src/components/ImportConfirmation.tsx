/**
 * =============================================================================
 * IMPORT CONFIRMATION COMPONENT
 * =============================================================================
 * 
 * Shows summary of parsed CSV and validation results.
 * User reviews the data before confirming import.
 * 
 * WHAT THIS DISPLAYS:
 * - Row count statistics (total, valid, invalid)
 * - Content type distribution (how many of each type)
 * - Detected column names
 * - Validation warnings (unknown columns)
 * - Validation errors (invalid rows)
 * - Optional preview of first few rows
 * 
 * REACT PATTERNS DEMONSTRATED:
 * - Derived state (computed from props)
 * - Conditional rendering
 * - List rendering with .map()
 * - Toggle state for preview section
 * 
 * USER DECISIONS:
 * - Confirm: Proceed with import (valid rows only)
 * - Cancel: Go back to upload step
 * =============================================================================
 */

import React, { useState } from 'react';
import { ParsedCsv, CsvValidation } from '../types/import';

/**
 * Props interface for ImportConfirmation component.
 */
interface ImportConfirmationProps {
  /** Parsed CSV data (headers + rows) */
  parsed: ParsedCsv;
  
  /** Validation results (errors, warnings, counts) */
  validation: CsvValidation;
  
  /** Called when user confirms import */
  onConfirm: () => void;
  
  /** Called when user cancels (goes back) */
  onCancel: () => void;
}

export const ImportConfirmation: React.FC<ImportConfirmationProps> = ({
  parsed,
  validation,
  onConfirm,
  onCancel,
}) => {
  // Toggle for showing/hiding preview section
  const [showPreview, setShowPreview] = useState(false);

  // ===========================================================================
  // COMPUTED/DERIVED VALUES
  // ===========================================================================

  /**
   * Calculate content type distribution from parsed rows.
   * Returns object like: { citation: 3, policy: 2, unknown: 1 }
   */
  const getContentTypeStats = (): Record<string, number> => {
    const stats: Record<string, number> = {};
    parsed.rows.forEach(row => {
      const type = row.content_type || 'unknown';
      stats[type] = (stats[type] || 0) + 1;
    });
    return stats;
  };

  const contentTypeStats = getContentTypeStats();

  /**
   * Generate a simple text preview of first few rows.
   */
  const generatePreview = (): string => {
    const previewRows = parsed.rows.slice(0, 3);
    return previewRows.map((row, i) => 
      `Row ${i + 1}: [${row.content_type}] ${row.title || row.action_title || row.policy_name || '(no title)'}`
    ).join('\n');
  };

  // ===========================================================================
  // RENDER
  // ===========================================================================
  return (
    <div className="card">
      <h2 style={{ marginBottom: '16px' }}>📊 Import Summary</h2>

      {/* ===================================================================
          STATS GRID
          =================================================================== 
          Three-column grid showing key statistics.
          Color-coded: success (green) for valid, error (red) for invalid.
          =================================================================== */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{validation.totalRows}</div>
          <div className="stat-label">Total Rows</div>
        </div>
        <div className="stat-card success">
          <div className="stat-value">{validation.validRows}</div>
          <div className="stat-label">Valid Rows</div>
        </div>
        <div className="stat-card error">
          <div className="stat-value">{validation.invalidRows}</div>
          <div className="stat-label">Invalid Rows</div>
        </div>
      </div>

      {/* ===================================================================
          CONTENT TYPE DISTRIBUTION
          =================================================================== 
          Shows how many items of each content type will be created.
          Helps user verify the CSV structure is correct.
          =================================================================== */}
      <div style={{ marginTop: '20px' }}>
        <h4 style={{ fontSize: '14px', marginBottom: '12px' }}>Content Types to Import:</h4>
        <div className="columns-list">
          {Object.entries(contentTypeStats).map(([type, count]) => (
            <span 
              key={type} 
              className={`column-tag ${type === 'unknown' ? 'required' : ''}`}
            >
              {type}: {count}
            </span>
          ))}
        </div>
      </div>

      {/* ===================================================================
          DETECTED COLUMNS
          =================================================================== 
          Lists all columns found in the CSV.
          The content_type column is highlighted as required.
          =================================================================== */}
      <div style={{ marginTop: '20px' }}>
        <h4 style={{ fontSize: '14px', marginBottom: '12px' }}>Detected Columns:</h4>
        <div className="columns-list">
          {parsed.headers.map(header => (
            <span 
              key={header} 
              className={`column-tag ${header === 'content_type' ? 'required' : ''}`}
            >
              {header}
            </span>
          ))}
        </div>
      </div>

      {/* ===================================================================
          VALIDATION WARNINGS
          =================================================================== 
          Warnings don't prevent import but inform user of potential issues.
          Common warning: unknown columns that will be ignored.
          =================================================================== */}
      {validation.warnings.length > 0 && (
        <div className="validation-messages">
          {validation.warnings.map((warning, i) => (
            <div key={i} className="validation-warning">
              ⚠️ {warning}
            </div>
          ))}
        </div>
      )}

      {/* ===================================================================
          VALIDATION ERRORS
          =================================================================== 
          Errors indicate rows that cannot be imported.
          Shows first 5 errors with "and X more" for large counts.
          =================================================================== */}
      {validation.errors.length > 0 && (
        <div className="validation-messages">
          <h4 style={{ fontSize: '14px', marginBottom: '12px', color: 'var(--color-danger)' }}>
            Validation Errors ({validation.errors.length}):
          </h4>
          {validation.errors.slice(0, 5).map((error, i) => (
            <div key={i} className="validation-error">
              Row {error.rowIndex}: {error.errors.join(', ')}
            </div>
          ))}
          {validation.errors.length > 5 && (
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '8px' }}>
              ... and {validation.errors.length - 5} more errors
            </div>
          )}
        </div>
      )}

      {/* ===================================================================
          SAMPLE PREVIEW TOGGLE
          =================================================================== 
          Optional expandable section showing first 3 rows.
          Helps user verify data looks correct.
          =================================================================== */}
      <button 
        className="sample-preview-toggle"
        onClick={() => setShowPreview(!showPreview)}
      >
        {showPreview ? '▼ Hide preview' : '▶ Show first 3 rows'}
      </button>
      
      {showPreview && (
        <div className="sample-preview">
          {generatePreview()}
        </div>
      )}

      {/* ===================================================================
          ACTION BUTTONS
          =================================================================== */}
      <div className="button-group">
        <button className="btn btn-secondary" onClick={onCancel}>
          ← Back
        </button>
        <button 
          className="btn btn-primary btn-lg" 
          onClick={onConfirm}
          disabled={validation.validRows === 0}
        >
          Import {validation.validRows} Row{validation.validRows !== 1 ? 's' : ''} →
        </button>
      </div>

      {/* Note about skipping invalid rows */}
      {validation.invalidRows > 0 && validation.validRows > 0 && (
        <p style={{ 
          textAlign: 'center', 
          marginTop: '12px', 
          fontSize: '12px', 
          color: 'var(--color-text-muted)' 
        }}>
          Invalid rows will be skipped during import
        </p>
      )}
    </div>
  );
};
