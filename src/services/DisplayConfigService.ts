/**
 * Display Config Service
 * ======================
 * Fetches and caches widget display mode configuration from the chat server.
 * 
 * Per PRD FR-7.11:
 * - Widget initialization MUST fetch display mode from backend before rendering
 * - Cache in sessionStorage with 5 minute TTL
 */

import { Settings } from "../types/Settings";

const CACHE_KEY = "rcb_display_config";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export type DisplayModeConfig = {
	preset: string;
	initial_state: "open" | "closed" | "embedded";
	notification_badge: {
		enabled: boolean;
		show_count: boolean;
		volume: number;
	};
	tooltip: {
		mode: "ALWAYS" | "CLOSE" | "START" | "NEVER";
		text: string;
	};
	embedded: boolean;
	flow_start_trigger: "ON_LOAD" | "ON_CHATBOT_INTERACT" | "ON_PAGE_INTERACT";
	mobile_optimizations: boolean;
	show_header: boolean;
	show_footer: boolean;
}

type CachedConfig = {
	config: DisplayModeConfig;
	timestamp: number;
}

/**
 * Get cached config from sessionStorage if valid
 */
function getCachedConfig(): DisplayModeConfig | null {
	try {
		const cached = sessionStorage.getItem(CACHE_KEY);
		if (!cached) return null;

		const parsed: CachedConfig = JSON.parse(cached);
		const age = Date.now() - parsed.timestamp;

		if (age < CACHE_TTL_MS) {
			return parsed.config;
		}

		// Cache expired, remove it
		sessionStorage.removeItem(CACHE_KEY);
		return null;
	} catch {
		return null;
	}
}

/**
 * Cache config in sessionStorage
 */
function setCachedConfig(config: DisplayModeConfig): void {
	try {
		const cached: CachedConfig = {
			config,
			timestamp: Date.now(),
		};
		sessionStorage.setItem(CACHE_KEY, JSON.stringify(cached));
	} catch {
		// sessionStorage not available, ignore
	}
}

/**
 * Fetch display config from the chat server
 * 
 * @param serverUrl - Base URL of the Flask chat server (e.g., "http://localhost:8001")
 * @param tenantId - Tenant identifier
 * @returns DisplayModeConfig or null if fetch fails
 */
export async function fetchDisplayConfig(
	serverUrl: string,
	tenantId: string
): Promise<DisplayModeConfig | null> {
	// Check cache first
	const cached = getCachedConfig();
	if (cached) {
		console.log("[DisplayConfig] Using cached config");
		return cached;
	}

	try {
		const url = `${serverUrl}/api/config/widget-display/public?tenant=${encodeURIComponent(tenantId)}`;
		const response = await fetch(url);

		if (!response.ok) {
			console.warn(`[DisplayConfig] Failed to fetch config: ${response.status}`);
			return null;
		}

		const data = await response.json();
		const config = data.display_mode as DisplayModeConfig;

		// Cache the config
		setCachedConfig(config);
		console.log("[DisplayConfig] Fetched and cached config:", config.preset);

		return config;
	} catch (error) {
		console.error("[DisplayConfig] Error fetching config:", error);
		return null;
	}
}

/**
 * Convert DisplayModeConfig to react-chatbotify Settings
 * 
 * @param config - Display mode configuration from server
 * @returns Partial Settings object to merge with existing settings
 */
export function configToSettings(config: DisplayModeConfig): Partial<Settings> {
	return {
		general: {
			embedded: config.embedded,
			flowStartTrigger: config.flow_start_trigger,
			showHeader: config.show_header,
			showFooter: config.show_footer,
		},
		tooltip: {
			mode: config.tooltip.mode,
			text: config.tooltip.text,
		},
		notification: {
			defaultToggledOn: config.notification_badge.enabled,
			showCount: config.notification_badge.show_count,
			volume: config.notification_badge.volume,
		},
		chatWindow: {
			defaultOpen: config.initial_state === "open",
		},
		device: {
			applyMobileOptimizations: config.mobile_optimizations,
		},
	};
}

/**
 * Fetch display config and convert to Settings in one call
 * 
 * @param serverUrl - Base URL of the Flask chat server
 * @param tenantId - Tenant identifier
 * @returns Partial Settings object or empty object if fetch fails
 */
export async function fetchDisplaySettings(
	serverUrl: string,
	tenantId: string
): Promise<Partial<Settings>> {
	const config = await fetchDisplayConfig(serverUrl, tenantId);
	if (!config) {
		return {};
	}
	return configToSettings(config);
}

/**
 * Clear cached display config
 * Call this when tenant changes or config needs refresh
 */
export function clearDisplayConfigCache(): void {
	try {
		sessionStorage.removeItem(CACHE_KEY);
	} catch {
		// ignore
	}
}
