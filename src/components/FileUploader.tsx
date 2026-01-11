/**
 * =============================================================================
 * FILE UPLOADER COMPONENT
 * =============================================================================
 * 
 * Drag-and-drop file upload with client-side CSV parsing.
 * 
 * FEATURES:
 * - Drag and drop zone
 * - Click to browse file picker
 * - File type validation (.csv only)
 * - File size validation (max 10MB)
 * - Client-side CSV parsing (no external library)
 * - Validation feedback
 * 
 * REACT PATTERNS DEMONSTRATED:
 * - useRef for accessing DOM elements (file input)
 * - useState for local component state
 * - Event handlers for drag/drop and file input
 * - Async/await for file reading
 * 
 * FILE READING FLOW:
 * 1. User drops file or clicks to select
 * 2. Validate file type and size
 * 3. Read file content as text (FileReader API)
 * 4. Parse CSV text into structured data
 * 5. Validate CSV structure and content types
 * 6. Pass results to parent component
 * =============================================================================
 */

import React, { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { ParsedCsv, CsvValidation } from '../types/import';
import { parseCSV, validateCSV, readFileAsText } from '../utils/csvParser';

/**
 * Props interface for FileUploader component.
 */
interface FileUploaderProps {
  /** Callback when file is successfully processed */
  onFileProcessed: (parsed: ParsedCsv, validation: CsvValidation) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onFileProcessed }) => {
  // ===========================================================================
  // LOCAL STATE
  // ===========================================================================
  
  /** True when user is dragging a file over the drop zone */
  const [isDragOver, setIsDragOver] = useState(false);
  
  /** True while file is being read/parsed */
  const [isProcessing, setIsProcessing] = useState(false);
  
  /** Error message to display (null if no error) */
  const [error, setError] = useState<string | null>(null);
  
  /** Info about selected file for display */
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null);
  
  /** Ref to hidden file input element */
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ===========================================================================
  // HELPER FUNCTIONS
  // ===========================================================================

  /**
   * Format file size in bytes to human-readable string.
   * 
   * @example formatFileSize(1024) → "1.0 KB"
   * @example formatFileSize(1048576) → "1.0 MB"
   */
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // ===========================================================================
  // FILE PROCESSING
  // ===========================================================================

  /**
   * Process an uploaded file.
   * 
   * VALIDATION STEPS:
   * 1. File type must be CSV (by extension or MIME type)
   * 2. File size must be under 10MB
   * 3. CSV must have at least one data row
   * 4. CSV must have content_type column
   * 
   * @param file - The File object from input or drag/drop
   */
  const processFile = async (file: File) => {
    // =========================================================================
    // FILE TYPE VALIDATION
    // =========================================================================
    // Check both MIME type and file extension because:
    // - Some systems don't set correct MIME type for CSV
    // - Extension check is a reliable fallback
    // =========================================================================
    const validTypes = ['text/csv', 'application/vnd.ms-excel', 'text/plain'];
    const validExtensions = ['.csv'];
    const hasValidExtension = validExtensions.some(ext => 
      file.name.toLowerCase().endsWith(ext)
    );
    
    if (!validTypes.includes(file.type) && !hasValidExtension) {
      setError('Please upload a CSV file (.csv)');
      return;
    }

    // =========================================================================
    // FILE SIZE VALIDATION
    // =========================================================================
    // 10MB limit prevents:
    // - Browser memory issues
    // - Long processing times
    // - Very large imports (use batching for those)
    // =========================================================================
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      setError('File too large. Maximum size is 10MB.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setFileInfo({ name: file.name, size: file.size });

    try {
      // =====================================================================
      // FILE READING
      // =====================================================================
      // FileReader API reads file content as text.
      // This is wrapped in a Promise for cleaner async/await syntax.
      // =====================================================================
      const text = await readFileAsText(file);
      
      // =====================================================================
      // CSV PARSING
      // =====================================================================
      // Custom parser handles:
      // - Header row extraction
      // - Quoted values with commas
      // - Line ending normalization (CRLF/LF)
      // =====================================================================
      const parsed = parseCSV(text);
      
      if (parsed.rowCount === 0) {
        setError('CSV file is empty or has no data rows.');
        setIsProcessing(false);
        return;
      }

      // =====================================================================
      // VALIDATION
      // =====================================================================
      // Checks:
      // - content_type column exists
      // - All content_type values are supported
      // - Each row has at least some data
      // =====================================================================
      const validation = validateCSV(parsed);
      
      // Pass results to parent (moves to next wizard step)
      onFileProcessed(parsed, validation);
      
    } catch (err) {
      setError('Failed to read or parse the CSV file. Please check the format.');
      console.error('File processing error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  // ===========================================================================
  // DRAG AND DROP HANDLERS
  // ===========================================================================

  /**
   * Handle drag over event - show visual feedback.
   */
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault(); // Required to allow drop
    setIsDragOver(true);
  };

  /**
   * Handle drag leave event - remove visual feedback.
   */
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  /**
   * Handle file drop - process the dropped file.
   */
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      processFile(files[0]); // Only process first file
    }
  };

  // ===========================================================================
  // FILE INPUT HANDLERS
  // ===========================================================================

  /**
   * Handle file selection from input element.
   */
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  /**
   * Trigger hidden file input when zone is clicked.
   */
  const handleClick = () => {
    fileInputRef.current?.click();
  };

  // ===========================================================================
  // RENDER
  // ===========================================================================
  return (
    <div className="card">
      <h2 style={{ marginBottom: '16px' }}>📁 Upload CSV File</h2>
      
      {/* ===================================================================
          DROP ZONE
          =================================================================== 
          Handles both drag/drop and click-to-browse.
          Visual feedback changes on drag over.
          Hidden file input is triggered by click.
          =================================================================== */}
      <div
        className={`upload-zone ${isDragOver ? 'drag-over' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <div className="upload-zone-icon">📄</div>
        <h3>Drop your CSV file here</h3>
        <p>or click to browse</p>
        <button type="button" className="btn btn-secondary">
          Choose File
        </button>
        {/* Hidden file input - triggered programmatically */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileChange}
        />
      </div>

      {/* Processing indicator */}
      {isProcessing && (
        <div className="loading" style={{ marginTop: '16px' }}>
          <div className="loading-spinner"></div>
          Processing file...
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="status-message error" style={{ marginTop: '16px' }}>
          {error}
        </div>
      )}

      {/* File info (shown after selection, before confirmation step) */}
      {fileInfo && !isProcessing && !error && (
        <div className="file-info">
          <div className="file-info-icon">📄</div>
          <div className="file-info-details">
            <div className="file-info-name">{fileInfo.name}</div>
            <div className="file-info-size">{formatFileSize(fileInfo.size)}</div>
          </div>
        </div>
      )}

      {/* ===================================================================
          CSV FORMAT HELP
          =================================================================== 
          Inline documentation helps users understand requirements.
          =================================================================== */}
      <div style={{ marginTop: '24px', fontSize: '13px', color: 'var(--color-text-muted)' }}>
        <strong>CSV Format Requirements:</strong>
        <ul style={{ marginTop: '8px', paddingLeft: '20px' }}>
          <li>First row must contain column headers</li>
          <li>Must include a <code style={{ background: '#e9ecef', padding: '2px 4px', borderRadius: '3px' }}>content_type</code> column</li>
          <li>Supported content types: <code>citation</code>, <code>regulatory_change_notice</code>, <code>action_plan</code>, <code>policy</code></li>
          <li>Other columns should match element codenames (e.g., <code>title</code>, <code>summary</code>)</li>
        </ul>
      </div>
    </div>
  );
};
