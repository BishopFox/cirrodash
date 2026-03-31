use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Deserialize, Debug)]
pub struct DomainListRequest {
    pub data: Vec<String>,
}

#[derive(Serialize, Debug)]
pub struct DomainResult {
    pub is_nxdomain: bool,
    pub root_domain: Option<String>,
    pub root_is_nxdomain: bool,
    pub root_iana_available: bool,
    pub error: Option<String>,
}

#[derive(Serialize, Debug)]
pub struct DomainAvailabilityResponse {
    pub results: BTreeMap<String, DomainResult>,
}

#[derive(Deserialize, Debug)]
pub struct FederatedCredentialDomainRequest {
    pub data: Vec<FederatedCredentialInfo>,
}

#[derive(Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct FederatedCredentialInfo {
    pub app_id: String,
    pub display_name: String,
    pub publisher_domain: String,
    pub issuers: Vec<String>,
}

#[derive(Serialize, Debug)]
pub struct FederatedCredentialDomainResult {
    pub app_id: String,
    pub display_name: String,
    pub publisher_domain: String,
    pub issuer: String,
    pub is_nxdomain: bool,
    pub root_domain: Option<String>,
    pub root_is_nxdomain: bool,
    pub root_iana_available: bool,
    pub error: Option<String>,
}

#[derive(Serialize, Debug)]
pub struct FederatedCredentialDomainResponse {
    pub results: Vec<FederatedCredentialDomainResult>,
}

#[derive(Deserialize, Debug)]
pub struct ReplyUrlDomainRequest {
    pub data: Vec<ReplyUrlInfo>,
}

#[derive(Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ReplyUrlInfo {
    pub app_id: String,
    pub display_name: String,
    pub app_tenant_id: Option<String>,
    pub reply_urls: Vec<String>,
}

#[derive(Serialize, Debug)]
pub struct ReplyUrlDomainResult {
    pub app_id: String,
    pub display_name: String,
    pub app_tenant_id: Option<String>,
    pub reply_url: String,
    pub is_nxdomain: bool,
    pub root_domain: Option<String>,
    pub root_is_nxdomain: bool,
    pub root_iana_available: bool,
    pub error: Option<String>,
}

#[derive(Serialize, Debug)]
pub struct ReplyUrlDomainResponse {
    pub results: Vec<ReplyUrlDomainResult>,
}

#[derive(Deserialize, Debug)]
pub struct ServicePrincipalLoginUrlRequest {
    pub data: Vec<ServicePrincipalInfo>,
}

#[derive(Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ServicePrincipalInfo {
    pub app_id: String,
    pub display_name: String,
    pub login_url: String,
}

#[derive(Serialize, Debug)]
pub struct ServicePrincipalLoginUrlResult {
    pub app_id: String,
    pub display_name: String,
    pub login_url: String,
    pub is_nxdomain: bool,
    pub root_domain: Option<String>,
    pub root_is_nxdomain: bool,
    pub root_iana_available: bool,
    pub error: Option<String>,
}

#[derive(Serialize, Debug)]
pub struct ServicePrincipalLoginUrlResponse {
    pub results: Vec<ServicePrincipalLoginUrlResult>,
}

#[derive(Deserialize, Debug)]
pub struct AppRedirectUriDomainRequest {
    pub data: Vec<AppRedirectUriInfo>,
}

#[derive(Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AppRedirectUriInfo {
    pub app_id: String,
    pub display_name: String,
    pub redirect_uris: Vec<String>,
}

#[derive(Serialize, Debug)]
pub struct AppRedirectUriDomainResult {
    pub app_id: String,
    pub display_name: String,
    pub redirect_uri: String,
    pub is_nxdomain: bool,
    pub root_domain: Option<String>,
    pub root_is_nxdomain: bool,
    pub root_iana_available: bool,
    pub error: Option<String>,
}

#[derive(Serialize, Debug)]
pub struct AppRedirectUriDomainResponse {
    pub results: Vec<AppRedirectUriDomainResult>,
}
