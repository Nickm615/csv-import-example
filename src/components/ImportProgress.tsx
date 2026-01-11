/**
 * =============================================================================
 * IMPORT PROGRESS COMPONENT
 * =============================================================================
 * 
 * Shows real-time progress during the bulk import operation.
 * 
 * FEATURES:
 * - Visual progress bar
 * - Current/total item count
 * - Percentage complete
 * - Name of item currently being processed
 * - "Don't close" warning
 * 
 * REACT PATTERNS DEMONSTRATED:
 * - Presentational component (no state, all from props)
 * - Computed values in render (percentage)
 * - Inline styles for dynamic width
 * 
 * WHY SHOW PROGRESS:
 * - User feedback during long operations
 * - Prevents user from thinking app is frozen
 * - Helps estimate remaining time
 * - Builds confidence in the process
 * =============================================================================
 */

import React from 'react';

/**
 * Props interface for ImportProgress component.
 */
interface ImportProgressProps {
  /** Number of items processed so far */
  current: number;
  
  /** Total number of items to process */
  total: number;
  
  /** Name/title of item currently being processed */
  currentItem?: string;
}

export const ImportProgress: React.FC<ImportProgressProps> = ({
  current,
  total,
  currentItem,
}) => {
  // Calculate percentage for progress bar
  const percentage = total > 0 ? Math.round((current / total) * 100) : 0;

  return (
    <div className="card">
      <h2 style={{ marginBottom: '16px', textAlign: 'center' }}>
        🔄 Importing Content...
      </h2>

      {/* ===================================================================
          PROGRESS BAR
          =================================================================== 
          Visual representation of import progress.
          Width is set dynamically based on percentage.
          CSS transition provides smooth animation.
          =================================================================== */}
      <div className="progress-container">
        <div className="progress-bar-bg">
          <div 
            className="progress-bar" 
            style={{ width: `${percentage}%` }}
          />
        </div>
        <div className="progress-text">
          {current} of {total} items ({percentage}%)
        </div>
      </div>

      {/* ===================================================================
          CURRENT ITEM
          =================================================================== 
          Shows the name of the item currently being created.
          Provides detailed feedback about what's happening.
          =================================================================== */}
      {currentItem && (
        <p style={{ 
          textAlign: 'center', 
          marginTop: '16px', 
          fontSize: '13px', 
          color: 'var(--color-text-muted)' 
        }}>
          Creating: {currentItem}
        </p>
      )}

      {/* ===================================================================
          WARNING MESSAGE
          =================================================================== 
          Important: User should not close the window during import.
          Closing would interrupt the process, leaving partial results.
          =================================================================== */}
      <p style={{ 
        textAlign: 'center', 
        marginTop: '24px', 
        fontSize: '12px', 
        color: 'var(--color-text-muted)' 
      }}>
        Please don't close this window...
      </p>
    </div>
  );
};
