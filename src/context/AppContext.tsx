/**
 * =============================================================================
 * KONTENT.AI CUSTOM APP SDK CONTEXT
 * =============================================================================
 * 
 * Provides React Context for the Kontent.ai Custom App SDK.
 * Handles SDK initialization and graceful fallback for development mode.
 * 
 * BEST PRACTICES DEMONSTRATED:
 * 1. SDK initialization in a Context Provider (not individual components)
 * 2. Graceful handling of development mode (running outside Kontent.ai)
 * 3. Type-safe context with TypeScript interfaces
 * 4. Custom hooks for accessing context values
 * 
 * KONTENT.AI CUSTOM APP SDK:
 * The @kontent-ai/custom-app-sdk provides:
 * - getCustomAppContext() - Get environment info when running in Kontent.ai
 * - Context includes: environmentId, userId, userEmail, userRoles, config
 * - Works ONLY when app is loaded inside Kontent.ai iframe
 * 
 * DEVELOPMENT MODE:
 * When running locally (npm run dev), the app is NOT inside Kontent.ai,
 * so the SDK will return an error. This is expected and handled gracefully.
 * The backend proxy still works using environment variables.
 * =============================================================================
 */

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { getCustomAppContext, CustomAppContext } from '@kontent-ai/custom-app-sdk';

/**
 * Type definition for the context value.
 * This defines what data is available to components using useAppContext().
 */
interface AppContextValue {
  /** The Kontent.ai context object (null if not connected or in dev mode) */
  context: CustomAppContext | null;
  
  /** True while the SDK is initializing */
  isLoading: boolean;
  
  /** Error message if SDK initialization failed (null on success or dev mode) */
  error: string | null;
  
  /** True if the app is running inside Kontent.ai iframe */
  isInsideKontent: boolean;
}

/**
 * React Context instance.
 * null is used as the default value - actual value is provided by the Provider.
 */
const AppContext = createContext<AppContextValue | null>(null);

interface AppContextProviderProps {
  children: ReactNode;
}

/**
 * AppContextProvider Component
 * 
 * This component MUST wrap your entire app (or at least all components
 * that need access to Kontent.ai context).
 * 
 * INITIALIZATION FLOW:
 * 1. Component mounts, sets isLoading = true
 * 2. Calls getCustomAppContext() from SDK
 * 3a. If successful (inside Kontent.ai): stores context, sets isInsideKontent = true
 * 3b. If error (outside Kontent.ai): sets isInsideKontent = false, no error shown
 * 4. Sets isLoading = false, renders children
 */
export const AppContextProvider: React.FC<AppContextProviderProps> = ({ children }) => {
  // State for the Kontent.ai context data
  const [context, setContext] = useState<CustomAppContext | null>(null);
  
  // Loading state - true until SDK initialization completes
  const [isLoading, setIsLoading] = useState(true);
  
  // Error state - populated if SDK returns a critical error
  const [error, setError] = useState<string | null>(null);
  
  // Flag indicating whether we're running inside Kontent.ai
  const [isInsideKontent, setIsInsideKontent] = useState(false);

  /**
   * Initialize the Custom App SDK on component mount.
   * useEffect with empty dependency array [] runs once on mount.
   */
  useEffect(() => {
    const initializeContext = async () => {
      try {
        // =====================================================================
        // CUSTOM APP SDK INITIALIZATION
        // =====================================================================
        // getCustomAppContext() communicates with the Kontent.ai parent window
        // via postMessage. It returns either:
        // - Success: { isError: false, context: CustomAppContext }
        // - Error: { isError: true, code: string, description: string }
        // =====================================================================
        const response = await getCustomAppContext();

        if (response.isError) {
          // Running outside Kontent.ai - expected in development
          console.warn('Custom App SDK:', response.code, response.description);
          setIsInsideKontent(false);
          setError(null);
        } else {
          // Running inside Kontent.ai - we have full context
          setContext(response.context);
          setIsInsideKontent(true);
        }
      } catch (err) {
        // SDK threw an exception - likely not inside Kontent.ai iframe
        console.warn('Running outside Kontent.ai environment');
        setIsInsideKontent(false);
      } finally {
        setIsLoading(false);
      }
    };

    initializeContext();
  }, []);

  return (
    <AppContext.Provider value={{ context, isLoading, error, isInsideKontent }}>
      {children}
    </AppContext.Provider>
  );
};

/**
 * useAppContext Hook
 * 
 * Returns the full context value including loading state and Kontent.ai context.
 * 
 * @throws Error if used outside of AppContextProvider
 */
export const useAppContext = (): AppContextValue => {
  const value = useContext(AppContext);
  if (!value) {
    throw new Error('useAppContext must be used within AppContextProvider');
  }
  return value;
};
