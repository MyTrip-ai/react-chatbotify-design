/**
 * useHandoff Hook
 * ===============
 * React hook for integrating handoff functionality with react-chatbotify.
 * 
 * Handles:
 * - WebSocket connection to chat server
 * - Receiving and displaying operator messages
 * - Mode change notifications
 */

import { useEffect, useRef, useCallback, useState } from "react";

import { useMessages } from "./useMessages";
import { 
	HandoffService, 
	OperatorMessage, 
	ConversationModeChanged,
	HandoffServiceConfig 
} from "../services/HandoffService";

export type ConversationMode = "ai" | "human" | "handoff_pending";

export type UseHandoffConfig = {
	serverUrl: string;
	threadId: string;
	enabled?: boolean;
	onModeChanged?: (mode: ConversationMode, operatorName?: string) => void;
}

export type UseHandoffReturn = {
	isConnected: boolean;
	currentMode: ConversationMode;
	operatorName: string | null;
	connect: () => void;
	disconnect: () => void;
}

/**
 * Hook for integrating handoff functionality
 * 
 * @example
 * ```tsx
 * const { isConnected, currentMode, operatorName } = useHandoff({
 *   serverUrl: "http://localhost:8001",
 *   threadId: "thread_abc123",
 *   enabled: true,
 *   onModeChanged: (mode, operator) => {
 *     console.log(`Mode changed to ${mode} by ${operator}`);
 *   }
 * });
 * ```
 */
export const useHandoff = (config: UseHandoffConfig): UseHandoffReturn => {
	const { injectMessage } = useMessages();
	const serviceRef = useRef<HandoffService | null>(null);
	const [isConnected, setIsConnected] = useState(false);
	const [currentMode, setCurrentMode] = useState<ConversationMode>("ai");
	const [operatorName, setOperatorName] = useState<string | null>(null);

	const { serverUrl, threadId, enabled = true, onModeChanged } = config;

	/**
	 * Handle incoming operator messages
	 */
	const handleOperatorMessage = useCallback((message: OperatorMessage) => {
		// Inject the operator message into the chat
		injectMessage(message.content, "bot");
		
		console.log(`[useHandoff] Operator ${message.operator_name}: ${message.content}`);
	}, [injectMessage]);

	/**
	 * Handle mode changes
	 */
	const handleModeChanged = useCallback((data: ConversationModeChanged) => {
		setCurrentMode(data.new_mode);
		setOperatorName(data.operator_name || null);
		
		// Notify via callback
		onModeChanged?.(data.new_mode, data.operator_name);
		
		// Inject system message about mode change
		if (data.new_mode === "human" && data.operator_name) {
			injectMessage(`${data.operator_name} has joined the conversation.`, "bot");
		} else if (data.new_mode === "ai" && data.old_mode === "human") {
			injectMessage("You are now chatting with AI.", "bot");
		}
	}, [onModeChanged, injectMessage]);

	/**
	 * Connect to the handoff service
	 */
	const connect = useCallback(() => {
		if (serviceRef.current?.isConnected()) {
			return;
		}

		const serviceConfig: HandoffServiceConfig = {
			serverUrl,
			threadId,
			onOperatorMessage: handleOperatorMessage,
			onModeChanged: handleModeChanged,
			onConnect: () => setIsConnected(true),
			onDisconnect: () => setIsConnected(false),
			onError: (error) => console.error("[useHandoff] Error:", error),
		};

		serviceRef.current = new HandoffService(serviceConfig);
		serviceRef.current.connect();
	}, [serverUrl, threadId, handleOperatorMessage, handleModeChanged]);

	/**
	 * Disconnect from the handoff service
	 */
	const disconnect = useCallback(() => {
		serviceRef.current?.disconnect();
		serviceRef.current = null;
		setIsConnected(false);
	}, []);

	// Auto-connect when enabled
	useEffect(() => {
		if (enabled && threadId) {
			connect();
		}

		return () => {
			disconnect();
		};
	}, [enabled, threadId, connect, disconnect]);

	// Update thread ID if it changes
	useEffect(() => {
		if (serviceRef.current && threadId) {
			serviceRef.current.setThreadId(threadId);
		}
	}, [threadId]);

	return {
		isConnected,
		currentMode,
		operatorName,
		connect,
		disconnect,
	};
};
