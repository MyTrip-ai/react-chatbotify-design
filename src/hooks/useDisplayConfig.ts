/**
 * useDisplayConfig Hook
 * =====================
 * React hook for fetching and applying display mode configuration.
 * 
 * Per PRD FR-7.11:
 * - Widget initialization MUST fetch display mode from backend before rendering
 * - Cache in sessionStorage (5 min TTL)
 */

import { useState, useEffect, useCallback } from "react";

import { Settings } from "../types/Settings";
import { 
	fetchDisplayConfig, 
	configToSettings,
	clearDisplayConfigCache,
	DisplayModeConfig
} from "../services/DisplayConfigService";

export type UseDisplayConfigOptions = {
	serverUrl: string;
	tenantId: string;
	enabled?: boolean;
	onConfigLoaded?: (config: DisplayModeConfig) => void;
}

export type UseDisplayConfigReturn = {
	settings: Partial<Settings> | null;
	config: DisplayModeConfig | null;
	loading: boolean;
	error: string | null;
	refetch: () => Promise<void>;
	clearCache: () => void;
}

/**
 * Hook for fetching display configuration and converting to Settings
 * 
 * @example
 * ```tsx
 * const { settings, loading, error } = useDisplayConfig({
 *   serverUrl: "http://localhost:8001",
 *   tenantId: "mytrip-ai"
 * });
 * 
 * if (loading) return <div>Loading...</div>;
 * 
 * return <ChatBot settings={{ ...baseSettings, ...settings }} />;
 * ```
 */
export const useDisplayConfig = (options: UseDisplayConfigOptions): UseDisplayConfigReturn => {
	const { serverUrl, tenantId, enabled = true, onConfigLoaded } = options;
	
	const [settings, setSettings] = useState<Partial<Settings> | null>(null);
	const [config, setConfig] = useState<DisplayModeConfig | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const fetchConfig = useCallback(async () => {
		if (!enabled || !serverUrl || !tenantId) {
			setLoading(false);
			return;
		}

		setLoading(true);
		setError(null);

		try {
			const fetchedConfig = await fetchDisplayConfig(serverUrl, tenantId);
			
			if (fetchedConfig) {
				setConfig(fetchedConfig);
				setSettings(configToSettings(fetchedConfig));
				onConfigLoaded?.(fetchedConfig);
			} else {
				setError("Failed to fetch display configuration");
			}
		} catch (err) {
			const message = err instanceof Error ? err.message : "Unknown error";
			setError(message);
			console.error("[useDisplayConfig] Error:", err);
		} finally {
			setLoading(false);
		}
	}, [serverUrl, tenantId, enabled, onConfigLoaded]);

	const clearCache = useCallback(() => {
		clearDisplayConfigCache();
		setConfig(null);
		setSettings(null);
	}, []);

	const refetch = useCallback(async () => {
		clearCache();
		await fetchConfig();
	}, [clearCache, fetchConfig]);

	// Fetch on mount and when dependencies change
	useEffect(() => {
		fetchConfig();
	}, [fetchConfig]);

	return {
		settings,
		config,
		loading,
		error,
		refetch,
		clearCache,
	};
};
