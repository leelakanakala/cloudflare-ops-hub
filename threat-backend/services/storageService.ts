import { Env, ThreatIndicator, FeedMetadata, FeedUpdateResult, KV_KEYS } from '../types';

/**
 * KV storage service for managing threat data and metadata
 */
export class StorageService {
	private env: Env;

	constructor(env: Env) {
		this.env = env;
	}

	/**
	 * Store feed metadata
	 */
	async storeFeedMetadata(metadata: FeedMetadata): Promise<void> {
		await this.env.THREAT_DATA.put(KV_KEYS.FEED_METADATA, JSON.stringify(metadata));
		console.log(`Stored feed metadata for feed: ${metadata.feed_id}`);
	}

	/**
	 * Get feed metadata
	 */
	async getFeedMetadata(): Promise<FeedMetadata | null> {
		const data = await this.env.THREAT_DATA.get(KV_KEYS.FEED_METADATA);
		if (!data) return null;
		
		try {
			return JSON.parse(data) as FeedMetadata;
		} catch (error) {
			console.error('Failed to parse feed metadata:', error);
			return null;
		}
	}

	/**
	 * Store threat indicators (R2: No size limits, single operation!)
	 */
	async storeIndicators(indicators: Map<string, ThreatIndicator>): Promise<void> {
		console.log(`Storing ${indicators.size} indicators in R2`);
		
		// Convert Map to object for JSON serialization
		const indicatorsObject = Object.fromEntries(indicators);
		const data = JSON.stringify(indicatorsObject);
		const sizeInMB = (data.length / 1024 / 1024).toFixed(2);
		
		console.log(`Storing ${sizeInMB}MB of indicator data in R2...`);
		
		// Single R2 write operation - no chunking needed!
		await this.env.THREAT_STORAGE.put('indicators.json', data, {
			httpMetadata: {
				contentType: 'application/json'
			},
			customMetadata: {
				count: indicators.size.toString(),
				updated_at: new Date().toISOString()
			}
		});
		
		console.log(`✅ Stored ${indicators.size} indicators (${sizeInMB}MB) in R2`);
	}

	/**
	 * Get all stored indicators (R2: Single read operation!)
	 */
	async getAllIndicators(): Promise<Map<string, ThreatIndicator>> {
		console.log('Loading indicators from R2');
		
		try {
			// Single R2 read operation
			const object = await this.env.THREAT_STORAGE.get('indicators.json');
			
			if (!object) {
				console.log('No indicators found in R2 storage');
				return new Map();
			}
			
			const data = await object.text();
			const sizeInMB = (data.length / 1024 / 1024).toFixed(2);
			
			const indicatorsObject = JSON.parse(data) as Record<string, ThreatIndicator>;
			const indicators = new Map(Object.entries(indicatorsObject));
			
			console.log(`✅ Loaded ${indicators.size} indicators (${sizeInMB}MB) from R2`);
			return indicators;
		} catch (error) {
			console.error('Failed to load indicators from R2:', error);
			return new Map();
		}
	}

	/**
	 * Get active indicators (non-expired)
	 */
	async getActiveIndicators(): Promise<Map<string, ThreatIndicator>> {
		const allIndicators = await this.getAllIndicators();
		const activeIndicators = new Map<string, ThreatIndicator>();
		const now = new Date();

		for (const [key, indicator] of allIndicators) {
			const expiresAt = new Date(indicator.expires_at);
			if (expiresAt > now) {
				activeIndicators.set(key, indicator);
			}
		}

		console.log(`Found ${activeIndicators.size} active indicators out of ${allIndicators.size} total`);
		return activeIndicators;
	}

	/**
	 * Clean up expired indicators
	 */
	async cleanupExpiredIndicators(): Promise<number> {
		const allIndicators = await this.getAllIndicators();
		const now = new Date();
		let expiredCount = 0;

		const expiredKeys: string[] = [];
		for (const [key, indicator] of allIndicators) {
			if (new Date(indicator.expires_at) <= now) {
				expiredKeys.push(key);
				expiredCount++;
			}
		}

		if (expiredKeys.length > 0) {
			console.log(`Cleaning up ${expiredKeys.length} expired indicators`);
			
			// Delete in batches
			const batchSize = 100;
			for (let i = 0; i < expiredKeys.length; i += batchSize) {
				const batch = expiredKeys.slice(i, i + batchSize);
				const promises = batch.map(key => this.env.THREAT_DATA.delete(`${KV_KEYS.INDICATORS_PREFIX}${key}`));
				await Promise.all(promises);
			}
		}

		return expiredCount;
	}

	/**
	 * Store last update timestamp
	 */
	async storeLastUpdate(timestamp: string): Promise<void> {
		await this.env.THREAT_DATA.put(KV_KEYS.LAST_UPDATE, timestamp);
	}

	/**
	 * Get last update timestamp
	 */
	async getLastUpdate(): Promise<string | null> {
		return await this.env.THREAT_DATA.get(KV_KEYS.LAST_UPDATE);
	}

	/**
	 * Store update statistics
	 */
	async storeUpdateStats(stats: FeedUpdateResult): Promise<void> {
		await this.env.THREAT_DATA.put(KV_KEYS.UPDATE_STATS, JSON.stringify(stats));
	}

	/**
	 * Get update statistics
	 */
	async getUpdateStats(): Promise<FeedUpdateResult | null> {
		const data = await this.env.THREAT_DATA.get(KV_KEYS.UPDATE_STATS);
		if (!data) return null;
		
		try {
			return JSON.parse(data) as FeedUpdateResult;
		} catch (error) {
			console.error('Failed to parse update stats:', error);
			return null;
		}
	}

	/**
	 * Store threat sources configuration
	 */
	async storeSourcesConfig(sources: any[]): Promise<void> {
		await this.env.THREAT_DATA.put(KV_KEYS.SOURCES_CONFIG, JSON.stringify(sources));
	}

	/**
	 * Get threat sources configuration
	 */
	async getSourcesConfig(): Promise<any[] | null> {
		const data = await this.env.THREAT_DATA.get(KV_KEYS.SOURCES_CONFIG);
		if (!data) return null;
		
		try {
			return JSON.parse(data);
		} catch (error) {
			console.error('Failed to parse sources config:', error);
			return null;
		}
	}

	/**
	 * Get storage statistics
	 */
	async getStorageStats(): Promise<{
		total_keys: number;
		indicators_count: number;
		metadata_size: number;
		last_cleanup: string | null;
	}> {
		// Get all keys
		const allKeys = await this.env.THREAT_DATA.list();
		const indicatorKeys = allKeys.keys.filter(key => key.name.startsWith(KV_KEYS.INDICATORS_PREFIX));
		
		// Get metadata size
		const metadata = await this.env.THREAT_DATA.get(KV_KEYS.FEED_METADATA);
		const metadataSize = metadata ? metadata.length : 0;

		return {
			total_keys: allKeys.keys.length,
			indicators_count: indicatorKeys.length,
			metadata_size: metadataSize,
			last_cleanup: await this.getLastUpdate()
		};
	}

	/**
	 * Clear all indicator data (including chunks)
	 */
	async clearAllIndicatorData(): Promise<void> {
		console.log('Clearing all indicator data...');
		
		// Clear single entry
		await this.env.THREAT_DATA.delete(KV_KEYS.ALL_INDICATORS);
		
		// Clear chunked data
		const chunkIndexData = await this.env.THREAT_DATA.get(KV_KEYS.INDICATORS_INDEX);
		if (chunkIndexData) {
			const chunkIndex = JSON.parse(chunkIndexData) as { total_chunks: number };
			
			// Delete all chunks
			const deletePromises = Array.from({ length: chunkIndex.total_chunks }, (_, index) =>
				this.env.THREAT_DATA.delete(`${KV_KEYS.INDICATORS_CHUNKS}${index}`)
			);
			
			await Promise.all([
				...deletePromises,
				this.env.THREAT_DATA.delete(KV_KEYS.INDICATORS_INDEX)
			]);
			
			console.log(`Cleared ${chunkIndex.total_chunks} chunks`);
		}
		
		console.log('All indicator data cleared');
	}

	/**
	 * Clear all data from storage (OPTIMIZED: Chunked storage support)
	 */
	async clearAllData(): Promise<void> {
		console.warn('Clearing all data from KV storage');
		
		// Clear all indicator data (including chunks)
		await this.clearAllIndicatorData();
		
		// Clear other data
		await Promise.all([
			this.env.THREAT_DATA.delete(KV_KEYS.FEED_METADATA),
			this.env.THREAT_DATA.delete(KV_KEYS.LAST_UPDATE),
			this.env.THREAT_DATA.delete(KV_KEYS.UPDATE_STATS),
			this.env.THREAT_DATA.delete(KV_KEYS.SOURCES_CONFIG)
		]);
		
		console.log('All data cleared from storage');
	}

	/**
	 * Backup indicators to a single JSON blob
	 */
	async backupIndicators(): Promise<string> {
		const indicators = await this.getAllIndicators();
		const backup = {
			timestamp: new Date().toISOString(),
			count: indicators.size,
			indicators: Object.fromEntries(indicators)
		};
		
		return JSON.stringify(backup, null, 2);
	}

	/**
	 * Restore indicators from backup
	 */
	async restoreIndicators(backupData: string): Promise<number> {
		try {
			const backup = JSON.parse(backupData) as { indicators: Record<string, ThreatIndicator> };
			const indicators = new Map<string, ThreatIndicator>();
			
			// Convert backup object to Map with proper typing
			for (const [key, value] of Object.entries(backup.indicators)) {
				indicators.set(key, value);
			}
			
			await this.storeIndicators(indicators);
			console.log(`Restored ${indicators.size} indicators from backup`);
			
			return indicators.size;
		} catch (error) {
			console.error('Error restoring indicators:', error);
			throw error;
		}
	}

	/**
	 * Get indicator by value
	 */
	async getIndicator(value: string): Promise<ThreatIndicator | null> {
		const data = await this.env.THREAT_DATA.get(`${KV_KEYS.INDICATORS_PREFIX}${value}`);
		if (!data) return null;
		
		try {
			return JSON.parse(data) as ThreatIndicator;
		} catch (error) {
			console.error(`Failed to parse indicator ${value}:`, error);
			return null;
		}
	}

	/**
	 * Check if indicator exists
	 */
	async hasIndicator(value: string): Promise<boolean> {
		const data = await this.env.THREAT_DATA.get(`${KV_KEYS.INDICATORS_PREFIX}${value}`);
		return data !== null;
	}

	/**
	 * Update single indicator
	 */
	async updateIndicator(value: string, indicator: ThreatIndicator): Promise<void> {
		await this.env.THREAT_DATA.put(`${KV_KEYS.INDICATORS_PREFIX}${value}`, JSON.stringify(indicator));
	}

	/**
	 * Delete single indicator
	 */
	async deleteIndicator(value: string): Promise<void> {
		await this.env.THREAT_DATA.delete(`${KV_KEYS.INDICATORS_PREFIX}${value}`);
	}
}
