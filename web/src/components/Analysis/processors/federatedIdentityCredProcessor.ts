export interface FederatedIdentityCredentialResult {
    app_id: string;
    display_name: string;
    publisher_domain: string;
    issuer: string;
    is_nxdomain: boolean;
    is_available: boolean;
    root_domain: string | null;
    root_is_nxdomain: boolean;
    root_iana_available: boolean;
    error: string | null;
}

export interface ProcessedFederatedIdentityCredentialResult {
    'App ID': string;
    'Display Name': string;
    'Publisher Domain': string;
    'NXDOMAIN': string;
    'Root Domain': string;
    'Root NXDOMAIN': string;
    'Root IANA Available': string;
    'Issuer': string;
    'Error': string;
}

export function processFederatedIdentityCredentialResults(results: FederatedIdentityCredentialResult[]): ProcessedFederatedIdentityCredentialResult[] {
    return results.map((result) => ({
        'App ID': result.app_id,
        'Display Name': result.display_name,
        'Publisher Domain': result.publisher_domain,
        'NXDOMAIN': result.is_nxdomain ? 'Yes' : 'No',
        'Root Domain': result.root_domain || 'N/A',
        'Root NXDOMAIN': result.root_domain ? (result.root_is_nxdomain ? 'Yes' : 'No') : 'N/A',
        'Root IANA Available': result.root_iana_available ? 'Yes' : 'No',
        'Issuer': result.issuer,

        'Error': result.error || ''
    }));
}