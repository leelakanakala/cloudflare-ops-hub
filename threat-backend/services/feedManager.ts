import { Env, FeedMetadata, FeedUpdateResult, ThreatIndicator } from '../types';
import { ThreatCollector } from './threatCollector';
import { CloudflareAPIService } from './cloudflareAPI';
import { StorageService } from './storageService';

/**
 * Main feed manager that orchestrates the threat feed update process
 */
export class FeedManager {
	private env: Env;
	private threatCollector: ThreatCollector;
	private cloudflareAPI: CloudflareAPIService;
	private storage: StorageService;

	constructor(env: Env) {
		this.env = env;
		this.threatCollector = new ThreatCollector(env);
		this.cloudflareAPI = new CloudflareAPIService(env);
		this.storage = new StorageService(env);
	}

	/**
	 * Initialize the threat feed system
	 */
	async initialize(): Promise<FeedMetadata> {
		console.log('Initializing dynamic threat feed system...');

		// Validate Cloudflare API credentials
		const credentialsValid = await this.cloudflareAPI.validateCredentials();
		if (!credentialsValid) {
			throw new Error('Invalid Cloudflare API credentials');
		}

		// Get or create the Gateway List
		const gatewayList = await this.cloudflareAPI.getOrCreateGatewayList();
		
		// Create or update feed metadata
		const metadata: FeedMetadata = {
			feed_id: gatewayList.id!,
			name: gatewayList.name,
			description: gatewayList.description || this.env.FEED_DESCRIPTION,
			created_at: gatewayList.created_at || new Date().toISOString(),
			last_updated: gatewayList.updated_at || new Date().toISOString(),
			total_indicators: gatewayList.count || 0,
			active_indicators: gatewayList.count || 0,
			update_frequency: `${this.env.FEED_UPDATE_INTERVAL_HOURS}h`,
			sources: this.threatCollector.getActiveSources().map(s => s.name)
		};

		await this.storage.storeFeedMetadata(metadata);
		console.log(`Initialized Gateway List: ${metadata.name} (${metadata.feed_id})`);

		return metadata;
	}

	/**
	 * Perform a complete threat feed update
	 */
	async updateThreatFeed(): Promise<FeedUpdateResult> {
		const startTime = Date.now();
		console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
		console.log('🚀 Starting threat feed update...');
		console.log(`⏱️  Start time: ${new Date().toISOString()}`);
		console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

		try {
			// Step 1: Collect fresh threat intelligence
			console.log('📥 Step 1/5: Collecting threat intelligence from sources...');
			console.log(`⏱️  Before collection: ${Date.now() - startTime}ms elapsed`);
			
			const collectionResult = await this.threatCollector.collectThreatIntelligence();
			
			console.log(`⏱️  After collection: ${Date.now() - startTime}ms elapsed`);
			console.log(`✓ Collected ${collectionResult.indicators.size} indicators from ${collectionResult.stats.successful_sources.length}/${collectionResult.stats.total_sources} sources`);
			console.log(`  - Unique IPs: ${collectionResult.stats.unique_ips}`);
			console.log(`  - Unique Domains: ${collectionResult.stats.unique_domains}`);

			// Step 2: Merge with existing indicators
			console.log('🔄 Step 2/5: Merging with existing indicators...');
			console.log(`⏱️  Before merge: ${Date.now() - startTime}ms elapsed`);
			
			const existingIndicators = await this.storage.getActiveIndicators();
			console.log(`  - Existing active indicators: ${existingIndicators.size}`);
			console.log(`⏱️  After loading existing: ${Date.now() - startTime}ms elapsed`);
			
			const mergedIndicators = this.mergeIndicators(existingIndicators, collectionResult.indicators);
			console.log(`✓ Merged to ${mergedIndicators.size} total indicators`);
			console.log(`⏱️  After merge: ${Date.now() - startTime}ms elapsed`);

			// Step 3: Store updated indicators in R2 (single operation!)
			console.log('💾 Step 3/5: Storing indicators in R2...');
			await this.storage.storeIndicators(mergedIndicators);
			console.log('✓ Indicators stored successfully');
			console.log(`⏱️  After R2 store: ${Date.now() - startTime}ms elapsed`);

			// Step 4: Update Cloudflare Gateway List
			console.log('☁️  Step 4/5: Updating Cloudflare Gateway List...');
			console.log(`⏱️  Before Gateway update: ${Date.now() - startTime}ms elapsed`);
			
			const metadata = await this.storage.getFeedMetadata();
			if (!metadata) {
				throw new Error('Feed metadata not found. Run initialize() first.');
			}

			const indicatorsArray = Array.from(mergedIndicators.values());
			console.log(`  - Uploading ${indicatorsArray.length} indicators to Gateway List...`);
			
			const uploadResult = await this.cloudflareAPI.updateGatewayListSnapshot(metadata.feed_id, indicatorsArray);
			console.log('✓ Gateway List updated successfully');
			console.log(`⏱️  After Gateway update: ${Date.now() - startTime}ms elapsed`);

			// Step 5: Update metadata and statistics
			console.log('📊 Step 5/5: Updating metadata and statistics...');
			const updatedMetadata: FeedMetadata = {
				...metadata,
				last_updated: new Date().toISOString(),
				total_indicators: mergedIndicators.size,
				active_indicators: mergedIndicators.size, // Gateway Lists don't distinguish created/updated
				sources: this.threatCollector.getActiveSources().map(s => s.name)
			};

			await this.storage.storeFeedMetadata(updatedMetadata);
			await this.storage.storeLastUpdate(new Date().toISOString());

			// Create update result - Gateway Lists return operation_id instead of counts
			const updateResult: FeedUpdateResult = {
				success: uploadResult.success,
				feed_id: metadata.feed_id,
				indicators_added: uploadResult.success ? mergedIndicators.size : 0,
				indicators_updated: 0, // Gateway Lists replace all items
				indicators_removed: 0, // R2 overwrites, no individual deletes
				processing_time_ms: Date.now() - startTime,
				errors: uploadResult.errors || []
			};

			await this.storage.storeUpdateStats(updateResult);

			console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
			console.log('✅ Feed update completed successfully!');
			console.log(`📊 Summary:`);
			console.log(`  - Total indicators: ${updateResult.indicators_added}`);
			console.log(`  - Processing time: ${(updateResult.processing_time_ms / 1000).toFixed(2)}s`);
			console.log(`  - Sources: ${collectionResult.stats.successful_sources.join(', ')}`);
			console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

			return updateResult;

		} catch (error) {
			console.error('Feed update failed:', error);
			
			const errorResult: FeedUpdateResult = {
				success: false,
				feed_id: '',
				indicators_added: 0,
				indicators_updated: 0,
				indicators_removed: 0,
				processing_time_ms: Date.now() - startTime,
				errors: [error instanceof Error ? error.message : String(error)]
			};

			await this.storage.storeUpdateStats(errorResult);
			throw error;
		}
	}

	/**
	 * Merge new indicators with existing ones
	 */
	private mergeIndicators(
		existing: Map<string, ThreatIndicator>,
		newIndicators: Map<string, ThreatIndicator>
	): Map<string, ThreatIndicator> {
		const merged = new Map(existing);

		for (const [key, newIndicator] of newIndicators) {
			if (merged.has(key)) {
				// Update existing indicator
				const existingIndicator = merged.get(key)!;
				
				// Merge sources (avoid duplicates)
				const allSources = [...new Set([...existingIndicator.sources, ...newIndicator.sources])];
				
				// Calculate new score (average of existing and new, weighted by source count)
				const totalWeight = allSources.length;
				const newScore = (existingIndicator.score + newIndicator.score) / 2;

				const updatedIndicator: ThreatIndicator = {
					...existingIndicator,
					score: Math.min(100, newScore), // Cap at 100
					sources: allSources,
					last_seen: newIndicator.last_seen,
					expires_at: newIndicator.expires_at // Use newer expiration
				};

				merged.set(key, updatedIndicator);
			} else {
				// Add new indicator
				merged.set(key, newIndicator);
			}
		}

		return merged;
	}

	/**
	 * Get feed status and statistics (FAST: Skip slow Gateway List API call)
	 */
	async getFeedStatus(): Promise<{
		metadata: FeedMetadata | null;
		last_update: string | null;
		update_stats: FeedUpdateResult | null;
		storage_stats: any;
		cloudflare_stats: any;
	}> {
		// Load all data in parallel for speed
		const [metadata, lastUpdate, updateStats, storageStats] = await Promise.all([
			this.storage.getFeedMetadata(),
			this.storage.getLastUpdate(),
			this.storage.getUpdateStats(),
			this.storage.getStorageStats()
		]);
		
		// Skip Gateway List API call - it's slow and not critical for status display
		// Use metadata counts instead
		const cloudflareStats = metadata ? {
			count: metadata.total_indicators,
			name: metadata.name,
			id: metadata.feed_id
		} : null;

		return {
			metadata,
			last_update: lastUpdate,
			update_stats: updateStats,
			storage_stats: storageStats,
			cloudflare_stats: cloudflareStats
		};
	}

	/**
	 * Check if an update is needed based on the configured interval
	 */
	async isUpdateNeeded(): Promise<boolean> {
		const lastUpdate = await this.storage.getLastUpdate();
		if (!lastUpdate) {
			return true; // Never updated before
		}

		const lastUpdateTime = new Date(lastUpdate);
		const now = new Date();
		const intervalHours = parseInt(this.env.FEED_UPDATE_INTERVAL_HOURS);
		const intervalMs = intervalHours * 60 * 60 * 1000;

		return (now.getTime() - lastUpdateTime.getTime()) >= intervalMs;
	}

	/**
	 * Force a feed update regardless of schedule
	 */
	async forceUpdate(): Promise<FeedUpdateResult> {
		console.log('Forcing threat feed update...');
		return await this.updateThreatFeed();
	}

	/**
	 * Get threat sources configuration
	 */
	getActiveSources() {
		return this.threatCollector.getActiveSources();
	}

	/**
	 * Update threat sources configuration
	 */
	async updateSourcesConfiguration(sources: any[]): Promise<void> {
		await this.storage.storeSourcesConfig(sources);
		this.threatCollector.updateSources(sources);
		console.log(`Updated threat sources configuration with ${sources.length} sources`);
	}

	/**
	 * Backup all feed data
	 */
	async backupFeedData(): Promise<{
		metadata: FeedMetadata | null;
		indicators: string;
		sources: any[] | null;
		timestamp: string;
	}> {
		const metadata = await this.storage.getFeedMetadata();
		const indicators = await this.storage.backupIndicators();
		const sources = await this.storage.getSourcesConfig();

		return {
			metadata,
			indicators,
			sources,
			timestamp: new Date().toISOString()
		};
	}

	/**
	 * Restore feed data from backup
	 */
	async restoreFeedData(backup: {
		metadata: FeedMetadata;
		indicators: string;
		sources: any[];
	}): Promise<void> {
		console.log('Restoring feed data from backup...');
		
		await this.storage.storeFeedMetadata(backup.metadata);
		await this.storage.restoreIndicators(backup.indicators);
		await this.storage.storeSourcesConfig(backup.sources);
		
		console.log('Feed data restored successfully');
	}

	/**
	 * Reset the entire feed (use with caution)
	 */
	async resetFeed(): Promise<void> {
		console.warn('Resetting entire threat feed...');
		
		// Clear all storage
		await this.storage.clearAllData();
		
		// Reinitialize
		await this.initialize();
		
		console.log('Feed reset completed');
	}
}
