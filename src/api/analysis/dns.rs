use hickory_resolver::{
    TokioResolver,
    config::{ResolverConfig, ResolverOpts},
    name_server::TokioConnectionProvider,
};
use icann_rdap_client::{
    http::Client,
    iana::MemoryBootstrapStore,
    prelude::{ClientConfig, create_client, rdap_bootstrapped_request},
};
use moka::future::Cache;
use std::str::FromStr;
use std::sync::LazyLock;

// Normalize domains to lowercase without trailing dots to improve cache hit rates
fn normalize_domain(domain: &str) -> Option<String> {
    let trimmed = domain.trim().trim_end_matches('.');
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_ascii_lowercase())
    }
}

// Global cache for storing domain availability results
static DNS_AVAILABILITY_CACHE: LazyLock<Cache<String, bool>> = LazyLock::new(|| {
    Cache::builder()
        .time_to_live(std::time::Duration::from_secs(300)) // Cache entries live for 5 minutes
        .time_to_idle(std::time::Duration::from_secs(180)) // Entries expire if not accessed for 3 minutes
        .max_capacity(10000) // Limit cache size
        .build()
});

// Global cache for storing NXDOMAIN results
static NXDOMAIN_CACHE: LazyLock<Cache<String, bool>> = LazyLock::new(|| {
    Cache::builder()
        .time_to_live(std::time::Duration::from_secs(300)) // Cache NXDOMAIN results for 5 minutes
        .time_to_idle(std::time::Duration::from_secs(180)) // Entries expire if not accessed for 3 minutes
        .max_capacity(10000) // Limit cache size
        .build()
});

// Global DNS resolver with optimized configuration
static DNS_RESOLVER: LazyLock<TokioResolver> = LazyLock::new(|| {
    let mut opts = ResolverOpts::default();

    // Optimize TTL values for caching DNS responses
    opts.positive_max_ttl = Some(std::time::Duration::from_secs(300)); // 5 minutes for positive responses
    opts.negative_max_ttl = Some(std::time::Duration::from_secs(60)); // 1 minute for negative responses

    // Optimize performance settings
    opts.timeout = std::time::Duration::from_secs(5); // Faster timeout
    opts.attempts = 2; // Reduce retry attempts
    opts.num_concurrent_reqs = 64; // Increase concurrent request capacity

    TokioResolver::builder_with_config(
        ResolverConfig::cloudflare(), // Use fast Cloudflare DNS
        TokioConnectionProvider::default(),
    )
    .with_options(opts)
    .build()
});

// Global RDAP client with optimized configuration
static RDAP_CLIENT: LazyLock<Client> = LazyLock::new(|| {
    let config = ClientConfig::default();

    let client = create_client(&config);
    client.expect("Failed to create RDAP client")
});

// Global RDAP bootstrap store
// We have to do it this way because RdapClient doesn't expose the store directly
static RDAP_BOOTSTRAP_STORE: LazyLock<MemoryBootstrapStore> =
    LazyLock::new(|| MemoryBootstrapStore::new());

pub async fn is_nxdomain(domain: &str) -> bool {
    let normalized = match normalize_domain(domain) {
        Some(val) => val,
        None => return true,
    };

    // Return cached result if available
    if let Some(cached_result) = NXDOMAIN_CACHE.get(&normalized).await {
        return cached_result;
    }

    let result = match DNS_RESOLVER.lookup_ip(&normalized).await {
        Ok(_) => false, // Domain exists
        Err(e) => {
            // Check if the error indicates NXDOMAIN
            e.is_nx_domain()
        }
    };

    // Cache the result
    NXDOMAIN_CACHE.insert(normalized, result).await;
    result
}

pub async fn check_domain_availability(
    domain: &str,
) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
    let normalized =
        normalize_domain(domain).ok_or_else(|| "Invalid domain format: empty".to_string())?;

    // Return cached result if available
    if let Some(cached_result) = DNS_AVAILABILITY_CACHE.get(&normalized).await {
        return Ok(cached_result);
    }

    // Perform domain availability check
    let query = icann_rdap_client::rdap::QueryType::from_str(&normalized)
        .map_err(|e| format!("Invalid domain format: {}", e))?;

    let rdap_response =
        rdap_bootstrapped_request(&query, &*RDAP_CLIENT, &*RDAP_BOOTSTRAP_STORE, |_| {}).await;

    let is_available = match rdap_response {
        Ok(_) => false, // Domain is registered
        Err(e) => {
            let error_str = e.to_string().to_lowercase();
            // Improved error detection for domain availability
            if error_str.contains("404")
                || error_str.contains("not found")
                || error_str.contains("no matching record")
                || error_str.contains("object does not exist")
                || error_str.contains("no data found")
            {
                true // Domain is available
            } else {
                return Err(format!("RDAP query failed: {}", e).into());
            }
        }
    };

    DNS_AVAILABILITY_CACHE
        .insert(normalized, is_available)
        .await;

    Ok(is_available)
}
