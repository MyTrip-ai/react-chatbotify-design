/**
 * Handoff Service
 * ===============
 * Handles WebSocket connection to the chat server for operator messaging.
 * 
 * Per Integration Guide Phase D:
 * - Listen for operator_message WebSocket events
 * - Inject operator messages into the chat
 */

import { io, Socket } from "socket.io-client";

export type OperatorMessage = {
	thread_id: string;
	message_id: string;
	content: string;
	operator_id: string;
	operator_name: string;
	timestamp: string;
}

export type ConversationModeChanged = {
	thread_id: string;
	old_mode: "ai" | "human" | "handoff_pending";
	new_mode: "ai" | "human" | "handoff_pending";
	mode_version: number;
	operator_id?: string;
	operator_name?: string;
	timestamp: string;
}

export type HandoffServiceConfig = {
	serverUrl: string;
	threadId: string;
	onOperatorMessage?: (message: OperatorMessage) => void;
	onModeChanged?: (data: ConversationModeChanged) => void;
	onConnect?: () => void;
	onDisconnect?: (reason: string) => void;
	onError?: (error: Error) => void;
}

/**
 * HandoffService manages the WebSocket connection to the chat server
 * for receiving operator messages in real-time.
 */
export class HandoffService {
	private socket: Socket | null = null;
	private config: HandoffServiceConfig;
	private connected = false;

	constructor(config: HandoffServiceConfig) {
		this.config = config;
	}

	/**
	 * Connect to the chat server WebSocket
	 */
	connect(): void {
		if (this.socket?.connected) {
			console.log("[Handoff] Already connected");
			return;
		}

		console.log("[Handoff] Connecting to", this.config.serverUrl);

		this.socket = io(this.config.serverUrl, {
			transports: ["websocket"],
			reconnection: true,
			reconnectionAttempts: 5,
			reconnectionDelay: 1000,
		});

		this.setupEventHandlers();
	}

	/**
	 * Setup WebSocket event handlers
	 */
	private setupEventHandlers(): void {
		if (!this.socket) return;

		this.socket.on("connect", () => {
			console.log("[Handoff] Connected");
			this.connected = true;
			
			// Join the thread room to receive messages
			this.socket?.emit("join_room", { thread_id: this.config.threadId });
			
			this.config.onConnect?.();
		});

		this.socket.on("disconnect", (reason: string) => {
			console.log("[Handoff] Disconnected:", reason);
			this.connected = false;
			this.config.onDisconnect?.(reason);
		});

		this.socket.on("connect_error", (error: Error) => {
			console.error("[Handoff] Connection error:", error);
			this.config.onError?.(error);
		});

		// Listen for operator messages (Phase D)
		this.socket.on("operator_message", (data: OperatorMessage) => {
			console.log("[Handoff] Operator message received:", data);
			
			// Only process messages for our thread
			if (data.thread_id === this.config.threadId) {
				this.config.onOperatorMessage?.(data);
			}
		});

		// Listen for mode changes
		this.socket.on("conversation_mode_changed", (data: ConversationModeChanged) => {
			console.log("[Handoff] Mode changed:", data);
			
			if (data.thread_id === this.config.threadId) {
				this.config.onModeChanged?.(data);
			}
		});
	}

	/**
	 * Disconnect from the chat server
	 */
	disconnect(): void {
		if (this.socket) {
			this.socket.disconnect();
			this.socket = null;
			this.connected = false;
			console.log("[Handoff] Disconnected");
		}
	}

	/**
	 * Check if currently connected
	 */
	isConnected(): boolean {
		return this.connected;
	}

	/**
	 * Update the thread ID and rejoin room
	 */
	setThreadId(threadId: string): void {
		this.config.threadId = threadId;
		
		if (this.socket?.connected) {
			this.socket.emit("join_room", { thread_id: threadId });
		}
	}

	/**
	 * Get the socket instance for advanced usage
	 */
	getSocket(): Socket | null {
		return this.socket;
	}
}

// Singleton instance for simple usage
let handoffInstance: HandoffService | null = null;

/**
 * Initialize the handoff service singleton
 */
export function initHandoffService(config: HandoffServiceConfig): HandoffService {
	if (handoffInstance) {
		handoffInstance.disconnect();
	}
	handoffInstance = new HandoffService(config);
	return handoffInstance;
}

/**
 * Get the handoff service singleton
 */
export function getHandoffService(): HandoffService | null {
	return handoffInstance;
}

/**
 * Disconnect and cleanup the handoff service
 */
export function cleanupHandoffService(): void {
	if (handoffInstance) {
		handoffInstance.disconnect();
		handoffInstance = null;
	}
}
