/**
 * =============================================================================
 * APPLICATION ENTRY POINT
 * =============================================================================
 * 
 * This is the main entry point for the CSV Import Custom App.
 * 
 * KEY CONCEPTS:
 * - React 18+ uses createRoot() for concurrent rendering
 * - StrictMode helps identify potential problems during development
 * - AppContextProvider wraps the app to provide Kontent.ai SDK context
 * 
 * ARCHITECTURE:
 * The component hierarchy is:
 *   <StrictMode>           → Development checks & warnings
 *     <AppContextProvider> → Initializes Custom App SDK, provides context
 *       <App />            → Main wizard component (upload → confirm → results)
 * =============================================================================
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { AppContextProvider } from './context/AppContext';
import './styles/main.css';

/**
 * Mount the React application to the DOM.
 * 
 * The '!' after getElementById('root') is a TypeScript non-null assertion,
 * telling the compiler we're certain this element exists in index.html.
 */
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* 
      AppContextProvider MUST wrap all components that need access to:
      - Kontent.ai environment context (environmentId, userEmail, etc.)
      - isInsideKontent flag to detect if running in Kontent.ai iframe
      - Loading and error states from SDK initialization
    */}
    <AppContextProvider>
      <App />
    </AppContextProvider>
  </React.StrictMode>
);
