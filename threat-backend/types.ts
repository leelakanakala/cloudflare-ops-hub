/// <reference types="@cloudflare/workers-types" />

// Environment bindings for Cloudflare Workers
export interface Env {
	THREAT_DATA: KVNamespace;
	THREAT_STORAGE: R2Bucket;
	CLOUDFLARE_API_TOKEN: string;
	CLOUDFLARE_ACCOUNT_ID?: string;
	SELECTED_ACCOUNT_ID?: string;
	THREAT_SOURCES_CONFIG: string;
	FEED_NAME: string;
	FEED_DESCRIPTION: string;
	MAX_INDICATORS_PER_BATCH: string;
	FEED_UPDATE_INTERVAL_HOURS: string;
}

// Threat intelligence source configuration
export interface ThreatSource {
	name: string;
	url: string;
	format: 'plain' | 'csv' | 'json';
	weight: number;
	timeout: number;
	user_agent: string;
	enabled: boolean;
	extract_domains: boolean;
	extract_ips: boolean;
}

// Parsed threat indicator (IP or domain)
export interface ThreatIndicator {
	value: string;
	type: 'ip' | 'domain';
	score: number;
	sources: string[];
	first_seen: string;
	last_seen: string;
	expires_at: string;
}

// Collection result from threat sources
export interface CollectionResult {
	indicators: Map<string, ThreatIndicator>;
	stats: {
		total_sources: number;
		successful_sources: string[];
		failed_sources: string[];
		total_raw_indicators: number;
		unique_ips: number;
		unique_domains: number;
		processing_time_ms: number;
	};
}

// Cloudflare Gateway Lists API types
export interface CloudflareGatewayList {
	id?: string;
	name: string;
	description?: string;
	type: 'IP' | 'SERIAL' | 'URL' | 'DOMAIN' | 'EMAIL';
	count?: number;
	created_at?: string;
	updated_at?: string;
}

export interface CloudflareGatewayListResponse {
	success: boolean;
	errors: any[];
	messages: any[];
	result: CloudflareGatewayList;
}

export interface CloudflareGatewayListUploadResponse {
	success: boolean;
	errors: any[];
	messages: any[];
	result: {
		operation_id: string;
	};
}

export interface CSVRecord {
	value: string;
	comment?: string;
	description?: string;
}

export interface FeedMetadata {
	feed_id: string;
	name: string;
	description: string;
	created_at: string;
	last_updated: string;
	total_indicators: number;
	active_indicators: number;
	update_frequency: string;
	sources: string[];
}

export interface FeedUpdateResult {
	success: boolean;
	feed_id: string;
	indicators_added: number;
	indicators_updated: number;
	indicators_removed: number;
	processing_time_ms: number;
	errors: string[];
}

export interface SystemStatus {
	last_update: string | null;
	last_update_success: boolean;
	total_indicators: number;
	unique_ips: number;
	unique_domains: number;
	gateway_list_id: string | null;
	gateway_list_name: string | null;
	sources_configured: number;
	sources_enabled: number;
	next_scheduled_update: string | null;
}

// Storage keys for KV namespace
export const KV_KEYS = {
	FEED_METADATA: 'feed:metadata',
	INDICATORS_PREFIX: 'indicators:',
	ALL_INDICATORS: 'indicators:bulk',
	INDICATORS_CHUNKS: 'indicators:chunks:',
	INDICATORS_INDEX: 'indicators:index',
	LAST_UPDATE: 'feed:last_update',
	UPDATE_STATS: 'feed:update_stats',
	SOURCES_CONFIG: 'config:sources'
} as const;

// API response wrapper
export interface APIResponse<T = any> {
	success: boolean;
	data?: T;
	error?: string;
	timestamp: string;
}

// Domain validation patterns
export const DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
export const IP_REGEX = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
