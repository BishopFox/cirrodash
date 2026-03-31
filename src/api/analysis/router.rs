use axum::extract::DefaultBodyLimit;
use axum::{Json, Router, response::IntoResponse, routing::post};
use futures::future::join_all;
use std::collections::{BTreeMap, HashSet};

use crate::api::analysis::dns as dns_analysis;
use crate::api::analysis::structs::*;

// Helper function to extract host from URL
fn extract_host_from_url(url_str: &str) -> Option<String> {
    url::Url::parse(url_str)
        .ok()?
        .host_str()
        .map(|h| h.to_string())
}

// Helper function to collect unique root domains from a list of domains
fn collect_unique_root_domains<F>(items: &[String], domain_extractor: F) -> HashSet<String>
where
    F: Fn(&str) -> Option<String>,
{
    let mut unique_root_domains = HashSet::new();

    for item in items {
        if let Some(domain) = domain_extractor(item) {
            if let Some(root_domain_str) = psl::domain_str(&domain) {
                unique_root_domains.insert(root_domain_str.to_string());
            }
        }
    }

    unique_root_domains
}

// Helper function to check availability for unique root domains sequentially
async fn check_domains_availability(
    unique_root_domains: HashSet<String>,
) -> BTreeMap<String, Result<bool, Box<dyn std::error::Error + Send + Sync>>> {
    let mut availability_results = BTreeMap::new();
    for root_domain in unique_root_domains {
        let availability_result = dns_analysis::check_domain_availability(&root_domain).await;
        availability_results.insert(root_domain, availability_result);
    }
    availability_results
}

// Helper function to process availability result
fn process_availability_result(
    availability_results: &BTreeMap<String, Result<bool, Box<dyn std::error::Error + Send + Sync>>>,
    root_domain: &str,
) -> (bool, Option<String>) {
    match availability_results.get(root_domain).unwrap() {
        Ok(available) => (*available, None),
        Err(e) => (
            false,
            Some(format!("Domain availability check failed: {}", e)),
        ),
    }
}

pub fn analysis_router() -> Router {
    Router::new()
        .route("/domain-availability", post(handle_managed_domains))
        .route(
            "/federated-identity-credential-domains",
            post(handle_federated_credential_domains),
        )
        .route("/reply-url-domains", post(handle_reply_url_domains))
        .route(
            "/service-principal-login-urls",
            post(handle_service_principal_login_urls),
        )
        .route(
            "/redirect-uri-domains",
            post(handle_app_redirect_uri_domains),
        )
        .layer(DefaultBodyLimit::max(50 * 1024 * 1024))
}

// Handle managed domain availability analysis
async fn handle_managed_domains(Json(payload): Json<DomainListRequest>) -> impl IntoResponse {
    let mut results = BTreeMap::new();

    // Collect unique root domains for availability checking
    let unique_root_domains =
        collect_unique_root_domains(&payload.data, |domain| Some(domain.to_string()));
    let mut domain_to_root = BTreeMap::new();
    for domain in &payload.data {
        if let Some(root_domain_str) = psl::domain_str(domain) {
            domain_to_root.insert(domain.clone(), root_domain_str.to_string());
        }
    }

    // Check domain availability sequentially for unique root domains
    let availability_results = check_domains_availability(unique_root_domains).await;

    // Process domains concurrently for NXDOMAIN checks
    let futures = payload.data.iter().map(|domain| {
        let domain = domain.clone();
        let domain_to_root = &domain_to_root;
        let availability_results = &availability_results;

        async move {
            let result = match psl::domain_str(&domain) {
                Some(root_domain_str) => {
                    // Run NXDOMAIN checks concurrently
                    let (is_nxdomain, root_is_nxdomain) = futures::future::join(
                        dns_analysis::is_nxdomain(&domain),
                        dns_analysis::is_nxdomain(root_domain_str),
                    )
                    .await;

                    // Use pre-fetched availability result
                    let root_domain_key = domain_to_root.get(&domain).unwrap();
                    let (root_iana_available, error) =
                        process_availability_result(availability_results, root_domain_key);

                    DomainResult {
                        is_nxdomain,
                        root_domain: Some(root_domain_str.to_string()),
                        root_is_nxdomain,
                        root_iana_available,
                        error,
                    }
                }
                None => DomainResult {
                    is_nxdomain: false,
                    root_domain: None,
                    root_is_nxdomain: false,
                    root_iana_available: false,
                    error: Some("Invalid domain format or not a valid public suffix".to_string()),
                },
            };
            (domain, result)
        }
    });

    let domain_results = join_all(futures).await;
    for (domain, result) in domain_results {
        results.insert(domain, result);
    }

    Json(DomainAvailabilityResponse { results })
}

// Handle federated identity credential domain analysis
async fn handle_federated_credential_domains(
    Json(payload): Json<FederatedCredentialDomainRequest>,
) -> impl IntoResponse {
    // Collect all issuers into a flat list for domain extraction
    let all_issuers: Vec<String> = payload
        .data
        .iter()
        .flat_map(|cred| cred.issuers.iter().cloned())
        .collect();

    // Collect unique root domains from issuers
    let unique_root_domains =
        collect_unique_root_domains(&all_issuers, |issuer| extract_host_from_url(issuer));
    let availability_results = check_domains_availability(unique_root_domains).await;

    let mut futures = Vec::new();

    for credential_info in &payload.data {
        let app_id = &credential_info.app_id;
        let display_name = &credential_info.display_name;
        let publisher_domain = &credential_info.publisher_domain;
        let issuers = &credential_info.issuers;

        // Process each issuer concurrently for NXDOMAIN checks
        for issuer in issuers {
            let app_id = app_id.clone();
            let display_name = display_name.clone();
            let publisher_domain = publisher_domain.clone();
            let issuer = issuer.clone();
            let availability_results = &availability_results;

            let future = async move {
                let url_host = extract_host_from_url(&issuer).unwrap_or_default();

                match psl::domain_str(&url_host) {
                    Some(root_domain_str) => {
                        // Run NXDOMAIN checks concurrently
                        let (is_nxdomain, root_is_nxdomain) = futures::future::join(
                            dns_analysis::is_nxdomain(&url_host),
                            dns_analysis::is_nxdomain(root_domain_str),
                        )
                        .await;

                        let (root_iana_available, error) =
                            process_availability_result(availability_results, root_domain_str);

                        FederatedCredentialDomainResult {
                            app_id,
                            display_name,
                            publisher_domain,
                            issuer,
                            is_nxdomain,
                            root_domain: Some(root_domain_str.to_string()),
                            root_is_nxdomain,
                            root_iana_available,
                            error,
                        }
                    }
                    None => FederatedCredentialDomainResult {
                        app_id,
                        display_name,
                        publisher_domain,
                        issuer,
                        is_nxdomain: false,
                        root_domain: None,
                        root_is_nxdomain: false,
                        root_iana_available: false,
                        error: Some(
                            "Invalid domain format or not a valid public suffix".to_string(),
                        ),
                    },
                }
            };
            futures.push(future);
        }
    }

    let results = join_all(futures).await;
    Json(FederatedCredentialDomainResponse { results })
}

// Handle reply URL domain analysis
async fn handle_reply_url_domains(Json(payload): Json<ReplyUrlDomainRequest>) -> impl IntoResponse {
    // Collect all reply URLs into a flat list for domain extraction
    let all_reply_urls: Vec<String> = payload
        .data
        .iter()
        .flat_map(|reply_info| reply_info.reply_urls.iter().cloned())
        .collect();

    // Collect unique root domains from reply URLs (filtering out IP addresses)
    let unique_root_domains = collect_unique_root_domains(&all_reply_urls, |reply_url| {
        let host = extract_host_from_url(reply_url)?;
        // Skip IP addresses
        if host.parse::<std::net::Ipv4Addr>().is_ok() || host.parse::<std::net::Ipv6Addr>().is_ok()
        {
            None
        } else {
            Some(host)
        }
    });

    let availability_results = check_domains_availability(unique_root_domains).await;
    let mut futures = Vec::new();

    for reply_url_info in &payload.data {
        let app_id = &reply_url_info.app_id;
        let display_name = &reply_url_info.display_name;
        let app_tenant_id = &reply_url_info.app_tenant_id;
        let reply_urls = &reply_url_info.reply_urls;

        // Process each reply URL concurrently for NXDOMAIN checks
        for reply_url in reply_urls {
            let app_id = app_id.clone();
            let display_name = display_name.clone();
            let app_tenant_id = app_tenant_id.clone();
            let reply_url = reply_url.clone();
            let availability_results = &availability_results;

            let future = async move {
                let url_host = extract_host_from_url(&reply_url).unwrap_or_default();

                // Check if the domain is an IP address
                if url_host.parse::<std::net::Ipv4Addr>().is_ok()
                    || url_host.parse::<std::net::Ipv6Addr>().is_ok()
                {
                    return ReplyUrlDomainResult {
                        app_id,
                        display_name,
                        app_tenant_id,
                        reply_url,
                        is_nxdomain: false,
                        root_domain: None,
                        root_is_nxdomain: false,
                        root_iana_available: false,
                        error: Some("IP address provided instead of domain".to_string()),
                    };
                }

                match psl::domain_str(&url_host) {
                    Some(root_domain_str) => {
                        // Run NXDOMAIN checks concurrently
                        let (is_nxdomain, root_is_nxdomain) = futures::future::join(
                            dns_analysis::is_nxdomain(&url_host),
                            dns_analysis::is_nxdomain(root_domain_str),
                        )
                        .await;

                        let (root_iana_available, error) =
                            process_availability_result(availability_results, root_domain_str);

                        ReplyUrlDomainResult {
                            app_id,
                            display_name,
                            app_tenant_id,
                            reply_url,
                            is_nxdomain,
                            root_domain: Some(root_domain_str.to_string()),
                            root_is_nxdomain,
                            root_iana_available,
                            error,
                        }
                    }
                    None => ReplyUrlDomainResult {
                        app_id,
                        display_name,
                        app_tenant_id,
                        reply_url,
                        is_nxdomain: false,
                        root_domain: None,
                        root_is_nxdomain: false,
                        root_iana_available: false,
                        error: Some(
                            "Invalid domain format or not a valid public suffix".to_string(),
                        ),
                    },
                }
            };
            futures.push(future);
        }
    }

    let results = join_all(futures).await;
    Json(ReplyUrlDomainResponse { results })
}

// Handle service principal login URL domain analysis
async fn handle_service_principal_login_urls(
    Json(payload): Json<ServicePrincipalLoginUrlRequest>,
) -> impl IntoResponse {
    // Collect all login URLs into a flat list for domain extraction
    let all_login_urls: Vec<String> = payload
        .data
        .iter()
        .map(|login_info| login_info.login_url.clone())
        .collect();

    // Collect unique root domains from login URLs
    let unique_root_domains = collect_unique_root_domains(&all_login_urls, |login_url| {
        extract_host_from_url(login_url)
    });
    let availability_results = check_domains_availability(unique_root_domains).await;

    let mut futures = Vec::new();

    for login_url_info in &payload.data {
        let app_id = login_url_info.app_id.clone();
        let display_name = login_url_info.display_name.clone();
        let login_url = login_url_info.login_url.clone();
        let availability_results = &availability_results;

        let future = async move {
            let url_host = extract_host_from_url(&login_url).unwrap_or_default();

            match psl::domain_str(&url_host) {
                Some(root_domain_str) => {
                    // Run NXDOMAIN checks concurrently
                    let (is_nxdomain, root_is_nxdomain) = futures::future::join(
                        dns_analysis::is_nxdomain(&url_host),
                        dns_analysis::is_nxdomain(root_domain_str),
                    )
                    .await;

                    let (root_iana_available, error) =
                        process_availability_result(availability_results, root_domain_str);

                    ServicePrincipalLoginUrlResult {
                        app_id,
                        display_name,
                        login_url,
                        is_nxdomain,
                        root_domain: Some(root_domain_str.to_string()),
                        root_is_nxdomain,
                        root_iana_available,
                        error,
                    }
                }
                None => ServicePrincipalLoginUrlResult {
                    app_id,
                    display_name,
                    login_url,
                    is_nxdomain: false,
                    root_domain: None,
                    root_is_nxdomain: false,
                    root_iana_available: false,
                    error: Some("Invalid domain format or not a valid public suffix".to_string()),
                },
            }
        };
        futures.push(future);
    }

    let results = join_all(futures).await;
    Json(ServicePrincipalLoginUrlResponse { results })
}

// Handle app redirect URI domain analysis
async fn handle_app_redirect_uri_domains(
    Json(payload): Json<AppRedirectUriDomainRequest>,
) -> impl IntoResponse {
    // Collect all redirect URIs into a flat list for domain extraction
    let all_redirect_uris: Vec<String> = payload
        .data
        .iter()
        .flat_map(|redirect_info| redirect_info.redirect_uris.iter().cloned())
        .collect();

    // Collect unique root domains from redirect URIs
    let unique_root_domains = collect_unique_root_domains(&all_redirect_uris, |redirect_uri| {
        extract_host_from_url(redirect_uri)
    });
    let availability_results = check_domains_availability(unique_root_domains).await;
    let mut futures = Vec::new();

    for redirect_uri_info in &payload.data {
        let app_id = &redirect_uri_info.app_id;
        let display_name = &redirect_uri_info.display_name;
        let redirect_uris = &redirect_uri_info.redirect_uris;

        // Process each redirect URI concurrently for NXDOMAIN checks
        for redirect_uri in redirect_uris {
            let app_id = app_id.clone();
            let display_name = display_name.clone();
            let redirect_uri = redirect_uri.clone();
            let availability_results = &availability_results;

            let future = async move {
                let url_host = extract_host_from_url(&redirect_uri).unwrap_or_default();

                match psl::domain_str(&url_host) {
                    Some(root_domain_str) => {
                        // Run NXDOMAIN checks concurrently
                        let (is_nxdomain, root_is_nxdomain) = futures::future::join(
                            dns_analysis::is_nxdomain(&url_host),
                            dns_analysis::is_nxdomain(root_domain_str),
                        )
                        .await;

                        let (root_iana_available, error) =
                            process_availability_result(availability_results, root_domain_str);

                        AppRedirectUriDomainResult {
                            app_id,
                            display_name,
                            redirect_uri,
                            is_nxdomain,
                            root_domain: Some(root_domain_str.to_string()),
                            root_is_nxdomain,
                            root_iana_available,
                            error,
                        }
                    }
                    None => AppRedirectUriDomainResult {
                        app_id,
                        display_name,
                        redirect_uri,
                        is_nxdomain: false,
                        root_domain: None,
                        root_is_nxdomain: false,
                        root_iana_available: false,
                        error: Some(
                            "Invalid domain format or not a valid public suffix".to_string(),
                        ),
                    },
                }
            };
            futures.push(future);
        }
    }

    let results = join_all(futures).await;
    Json(AppRedirectUriDomainResponse { results })
}
