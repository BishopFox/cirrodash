export interface servicePrincipalLoginUrlProcessorResult {
    app_id: string;
    display_name: string;
    login_url: string;
    is_nxdomain: boolean;
    root_domain: string | null;
    root_is_nxdomain: boolean;
    root_iana_available: boolean;
    error: string | null;
}

export interface ProcessedServicePrincipalLoginUrlResult {
    'App ID': string;
    'Display Name': string;
    'NXDOMAIN': string;
    'Root Domain': string;
    'Root NXDOMAIN': string;
    'Root IANA Available': string;
    'Login URL': string;
    'Error': string;
}

export function processServicePrincipalLoginUrlResults(results: servicePrincipalLoginUrlProcessorResult[]): ProcessedServicePrincipalLoginUrlResult[] {
    return results.map((result) => ({
        'App ID': result.app_id,
        'Display Name': result.display_name,
        'Login URL': result.login_url,
        'NXDOMAIN': result.is_nxdomain ? 'Yes' : 'No',
        'Root Domain': result.root_domain || 'N/A',
        'Root NXDOMAIN': result.root_is_nxdomain ? 'Yes' : 'No',
        'Root IANA Available': result.root_iana_available ? 'Yes' : 'No',
        'Error': result.error || ''
    }));
}